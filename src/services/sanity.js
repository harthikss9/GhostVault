const { createClient } = require('@sanity/client');

// Sanity CMS service
class SanityService {
  constructor() {
    this.client = createClient({
      projectId: process.env.SANITY_PROJECT_ID,
      dataset: process.env.SANITY_DATASET || 'production',
      useCdn: false,
      apiVersion: '2023-10-01',
      token: process.env.SANITY_TOKEN,
    });
  }

  /**
   * Saves a memory document to Sanity
   * @param {Object} params - { userId, textTokenized }
   * @returns {Promise<Object>} - Created memory document
   */
  async saveMemory({ userId, textTokenized }) {
    try {
      if (!userId || !textTokenized) {
        throw new Error('userId and textTokenized are required');
      }

      const memoryDoc = {
        _type: 'memory',
        userId: userId,
        rawTextTokenized: textTokenized,
        createdAt: new Date().toISOString(),
      };

      const result = await this.client.create(memoryDoc);
      return result;
    } catch (error) {
      console.error('Sanity saveMemory error:', error.message);
      throw new Error(`Failed to save memory: ${error.message}`);
    }
  }

  /**
   * Retrieves memory documents by their IDs
   * @param {string[]} ids - Array of memory document IDs
   * @returns {Promise<Object[]>} - Array of memory documents
   */
  async getMemoryByIds(ids) {
    try {
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return [];
      }

      // Sanity query to fetch documents by IDs
      const query = `*[_type == "memory" && _id in $ids] {
        _id,
        _type,
        userId,
        rawTextTokenized,
        createdAt
      }`;

      const params = { ids: ids };
      const memories = await this.client.fetch(query, params);
      return memories;
    } catch (error) {
      console.error('Sanity getMemoryByIds error:', error.message);
      throw new Error(`Failed to get memories: ${error.message}`);
    }
  }

  /**
   * Saves a reflection document to Sanity
   * @param {Object} params - { userId, query, usedMemories, score, missingInfo }
   * @returns {Promise<Object>} - Created reflection document
   */
  async saveReflection({ userId, query, usedMemories, score, missingInfo }) {
    try {
      if (!userId || !query) {
        throw new Error('userId and query are required');
      }

      const reflectionDoc = {
        _type: 'reflection',
        userId: userId,
        query: query,
        usedMemories: usedMemories || [],
        score: score || null,
        missingInfo: missingInfo || null,
        createdAt: new Date().toISOString(),
      };

      const result = await this.client.create(reflectionDoc);
      return result;
    } catch (error) {
      console.error('Sanity saveReflection error:', error.message);
      throw new Error(`Failed to save reflection: ${error.message}`);
    }
  }
}

module.exports = new SanityService();

