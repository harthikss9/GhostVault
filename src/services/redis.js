const redis = require('redis');

// Redis service for caching
class RedisService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      // Parse Redis URL or use separate config
      const redisUrl = process.env.REDIS_URL;
      
      let clientConfig;
      
      if (redisUrl && redisUrl.includes('://')) {
        // If full URL format provided, use it
        clientConfig = {
          url: redisUrl,
        };
      } else {
        // Use separate username, password, and socket config (Redis Labs format)
        // Parse host:port from REDIS_URL or use defaults
        let host = 'localhost';
        let port = 6379;
        
        if (redisUrl && redisUrl.includes(':')) {
          const parts = redisUrl.split(':');
          host = parts[0];
          port = parseInt(parts[1]) || 6379;
        } else if (redisUrl) {
          host = redisUrl;
        }
        
        clientConfig = {
          username: process.env.REDIS_USERNAME || 'default',
          password: process.env.REDIS_PASSWORD,
          socket: {
            host: host,
            port: port,
          },
        };
      }
      
      this.client = redis.createClient(clientConfig);

      this.client.on('error', (err) => {
        console.error('Redis Client Error', err);
        this.isConnected = false;
      });

      await this.client.connect();
      this.isConnected = true;
      console.log('Redis connected successfully');
    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      this.isConnected = false;
      throw error; // Re-throw to allow caller to handle
    }
  }

  async get(key) {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }
    return await this.client.get(key);
  }

  async set(key, value, expirationSeconds = null) {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }
    if (expirationSeconds) {
      return await this.client.setEx(key, expirationSeconds, value);
    }
    return await this.client.set(key, value);
  }

  async delete(key) {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }
    return await this.client.del(key);
  }

  /**
   * Ensures the vector search index exists
   * @private
   */
  async ensureIndex() {
    try {
      // Check if index exists using FT.INFO
      try {
        await this.client.sendCommand(['FT.INFO', 'memory:index']);
      } catch (error) {
        // Index doesn't exist, create it
        // Vector field: embedding (VECTOR type, FLAT algorithm, DIM=1536 for OpenAI embeddings)
        // Using FT.CREATE with JSON schema and vector field
        await this.client.sendCommand([
          'FT.CREATE',
          'memory:index',
          'ON', 'JSON',
          'PREFIX', '1', 'memory:embedding:',
          'SCHEMA',
          '$.memoryId', 'AS', 'memoryId', 'TEXT',
          '$.userId', 'AS', 'userId', 'TEXT',
          '$.embedding', 'AS', 'embedding', 'VECTOR', 'FLAT', '6',
          'TYPE', 'FLOAT32',
          'DIM', '1536',
          'DISTANCE_METRIC', 'COSINE'
        ]);
        console.log('Redis vector index created');
      }
    } catch (error) {
      // Index might already exist or other error
      if (!error.message.includes('Index already exists') && 
          !error.message.includes('already exists')) {
        console.error('Error ensuring index:', error.message);
      }
    }
  }

  /**
   * Stores an embedding vector for a memory
   * @param {string} memoryId - The memory document ID
   * @param {number[]} embeddingVector - The embedding vector array
   * @param {string} userId - Optional userId to associate with the embedding
   * @returns {Promise<string>} - Redis key where embedding was stored
   */
  async storeEmbedding(memoryId, embeddingVector, userId = null) {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }

    if (!memoryId || !embeddingVector || !Array.isArray(embeddingVector)) {
      throw new Error('memoryId and embeddingVector (array) are required');
    }

    try {
      // Ensure index exists
      await this.ensureIndex();

      const key = `memory:embedding:${memoryId}`;
      const embeddingData = {
        memoryId: memoryId,
        embedding: embeddingVector,
      };
      
      // Add userId if provided
      if (userId) {
        embeddingData.userId = userId;
      }

      // Store as JSON document using JSON.SET
      await this.client.sendCommand([
        'JSON.SET',
        key,
        '$',
        JSON.stringify(embeddingData)
      ]);

      return key;
    } catch (error) {
      console.error('Redis storeEmbedding error:', error.message);
      throw new Error(`Failed to store embedding: ${error.message}`);
    }
  }

  /**
   * Searches for similar embeddings using vector similarity
   * @param {string} userId - User ID to filter results
   * @param {number[]} queryEmbedding - Query embedding vector
   * @param {number} topK - Number of top results to return (default: 5)
   * @returns {Promise<Array>} - Array of { memoryId, score, embedding } objects
   */
  async searchEmbedding(userId, queryEmbedding, topK = 5) {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }

    if (!queryEmbedding || !Array.isArray(queryEmbedding)) {
      throw new Error('queryEmbedding (array) is required');
    }

    try {
      // Ensure index exists
      await this.ensureIndex();

      // Format vector for Redis - needs to be binary blob for vector search
      // Convert array to Buffer for binary format
      const vectorBuffer = Buffer.allocUnsafe(queryEmbedding.length * 4);
      for (let i = 0; i < queryEmbedding.length; i++) {
        vectorBuffer.writeFloatBE(queryEmbedding[i], i * 4);
      }

      // Build KNN query for vector similarity search
      // Syntax: (filter)=>[KNN topK @vectorField $queryVector AS score]
      let query;
      if (userId) {
        query = `(@userId:${userId})=>[KNN ${topK} @embedding $queryVector AS score]`;
      } else {
        query = `*=>[KNN ${topK} @embedding $queryVector AS score]`;
      }

      // Perform vector similarity search using FT.SEARCH
      // Pass vector as binary blob
      const searchCommand = [
        'FT.SEARCH',
        'memory:index',
        query,
        'PARAMS', '2', 'queryVector', vectorBuffer,
        'DIALECT', '2',
        'SORTBY', 'score',
        'RETURN', '2', 'memoryId', 'embedding',
        'LIMIT', '0', topK.toString()
      ];

      const rawResults = await this.client.sendCommand(searchCommand);

      // Parse results - FT.SEARCH returns: [totalCount, key1, [field1, value1, field2, value2, ...], key2, ...]
      // With SORTBY score, the score might be included in the field array or as a separate element
      const formattedResults = [];
      if (rawResults && Array.isArray(rawResults) && rawResults.length > 1) {
        const totalCount = rawResults[0];
        const documents = rawResults.slice(1);
        
        let i = 0;
        while (i < documents.length) {
          const key = documents[i];
          const fields = documents[i + 1];
          
          if (key && Array.isArray(fields)) {
            const doc = {};
            let score = 0;
            
            // Parse fields array: [field1, value1, field2, value2, ...]
            for (let j = 0; j < fields.length; j += 2) {
              const fieldName = fields[j];
              const fieldValue = fields[j + 1];
              
              if (fieldName === 'score') {
                score = parseFloat(fieldValue) || 0;
              } else {
                doc[fieldName] = fieldValue;
              }
            }
            
            // Try to parse embedding if it's a JSON string
            let embedding = null;
            if (doc.embedding) {
              try {
                embedding = typeof doc.embedding === 'string' 
                  ? JSON.parse(doc.embedding) 
                  : doc.embedding;
              } catch (e) {
                embedding = doc.embedding;
              }
            }
            
            formattedResults.push({
              memoryId: doc.memoryId || key.replace('memory:embedding:', ''),
              score: score,
              embedding: embedding,
            });
          }
          
          i += 2; // Move to next document pair
        }
      }

      return formattedResults;
    } catch (error) {
      console.error('Redis searchEmbedding error:', error.message);
      throw new Error(`Failed to search embeddings: ${error.message}`);
    }
  }

  /**
   * Formats embedding vector for Redis vector field
   * @param {number[]} vector - Embedding vector array
   * @returns {string} - Formatted vector string for Redis (comma-separated)
   * @private
   */
  formatVectorForRedis(vector) {
    // Redis expects vector as a comma-separated string of floats
    return vector.map(v => v.toString()).join(',');
  }
}

module.exports = new RedisService();

