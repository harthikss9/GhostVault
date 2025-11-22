# GhostVault AI

A secure, memory-based AI chat system that protects personally identifiable information (PII) through tokenization while maintaining intelligent conversation context.

## Overview

GhostVault AI is an intelligent chat system that:
- **Detects and tokenizes PII** to protect sensitive information (emails, phones, addresses, credit cards, SSNs, dates, medical data, names, locations, organizations)
- **Stores memories** with vector embeddings for semantic search
- **Answers questions** using relevant context from past conversations
- **Self-improves** through reflection and learning from interactions

## Sponsor Technologies

GhostVault AI is powered by:

- **Skyflow**: PII tokenization and secure data vault management
- **Sanity**: Structured memory and reflection storage (CMS)
- **RedisVL**: Vector memory storage for semantic search
- **Postman**: Automated API testing and documentation

## API Endpoints

### POST `/ingest`
Ingest text with automatic PII detection and tokenization.

**Request Body:**
```json
{
  "userId": "u1",
  "text": "Hi I'm John from San Jose. Email: john@gmail.com"
}
```

**Response:**
```json
{
  "status": "ok",
  "memoryId": "memory_abc123"
}
```

### POST `/chat`
Query the AI with context from stored memories.

**Request Body:**
```json
{
  "userId": "u1",
  "query": "What have I told you about myself?"
}
```

**Response:**
```json
{
  "answer": "Based on your previous messages, you mentioned...",
  "reflectionSummary": {
    "usedMemories": ["memory_abc123"],
    "score": 85,
    "missingInfo": null
  }
}
```

### GET `/health`
Health check endpoint to verify server status.

**Response:**
```json
{
  "status": "ok",
  "message": "Ghost Vault API is running"
}
```

## How It Works

### 1. Ingest Flow
```
User Text → PII Detection → Skyflow Tokenization → PII Replacement 
→ Sanity Storage → Embedding Generation → Redis Vector Storage
```

1. **PII Detection**: Automatically detects multiple PII types including:
   - **Email addresses** (regex-based)
   - **Phone numbers** (various formats)
   - **Credit card numbers** (13-16 digits)
   - **Social Security Numbers (SSN)** (XXX-XX-XXXX format)
   - **Street addresses** (US-style with street suffixes)
   - **Dates** (numeric formats: MM/DD/YYYY, YYYY-MM-DD, and month name formats)
   - **Medical hints** (keywords like "diagnosed with", "prescribed", "allergy to", etc.)
   - **Names** (heuristic-based from "I am", "I'm", "My name is" patterns)
   - **Locations** (heuristic-based from "from X", "in X" patterns)
   - **Organizations** (heuristic-based from "at X", "for X" patterns)
2. **Tokenization**: Sensitive PII is tokenized via Skyflow, replacing real values with secure tokens
3. **Memory Storage**: Tokenized text is saved to Sanity CMS as a memory document
4. **Vector Embedding**: Text is embedded using OpenAI's embedding model
5. **Vector Storage**: Embedding is stored in Redis with vector search capabilities

### 2. Chat Flow
```
User Query → Query Embedding → Vector Search → Memory Retrieval 
→ Context-Aware Answer → Reflection Analysis → Reflection Storage
```

1. **Query Embedding**: User query is converted to a vector embedding
2. **Vector Search**: Redis performs similarity search to find top 5 relevant memories
3. **Memory Retrieval**: Full memory documents are fetched from Sanity
4. **Answer Generation**: Claude AI generates context-aware answers using retrieved memories
5. **Reflection**: System analyzes answer quality and memory usage
6. **Storage**: Reflection data is saved to Sanity for continuous improvement

## Self-Improving Agent Loop

GhostVault AI implements a self-improving feedback loop:

1. **Answer Generation**: Provides answers based on available memories
2. **Reflection Analysis**: Evaluates answer quality, identifies used memories, and detects missing information
3. **Reflection Storage**: Saves reflection data including:
   - Which memories were actually used
   - Quality score (0-100)
   - Missing information that would improve answers
4. **Continuous Learning**: Reflection data enables:
   - Better memory selection strategies
   - Identification of knowledge gaps
   - Quality metrics tracking
   - Future improvements to answer relevance

This feedback loop allows the system to learn from each interaction and improve over time.

## Project Structure

```
/ghostvault
  /src
    /routes
      ingest.js    - Data ingestion endpoint
      chat.js      - Chat API endpoint
    /services
      skyflow.js   - PII tokenization service
      sanity.js    - Sanity CMS integration
      redis.js     - Redis vector storage
      llm.js       - Claude AI & OpenAI embeddings
    /utils
      detectPII.js - PII detection utilities
  index.js         - Express server entry point
  package.json     - Project dependencies
```

## Installation

1. **Clone the repository** (if applicable)

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file with:
   ```env
   # Skyflow
   SKYFLOW_VAULT_ID=your_vault_id
   SKYFLOW_API_KEY=your_skyflow_key
   
   # Sanity
   SANITY_PROJECT_ID=your_project_id
   SANITY_DATASET=production
   SANITY_TOKEN=your_sanity_token
   
   # Redis
   REDIS_URL=your_redis_url
   
   # AI Services
   CLAUDE_API_KEY=your_claude_key
   OPENAI_EMBEDDING_KEY=your_openai_key
   ```

4. **Start the server:**
   ```bash
   npm start
   ```

   The server will run on `http://localhost:3000`

## Demo Instructions

### Using Postman

1. **Import the Postman Collection:**
   - Open Postman
   - Import `Ghost_Vault.postman_collection.json`
   - The collection includes all API endpoints

2. **Test the Ingest Endpoint:**
   - Select the "Ingest" request
   - The request body is pre-configured with:
     ```json
     {
       "userId": "u1",
       "text": "Hi I'm John from San Jose. Email: john@gmail.com"
     }
     ```
   - Click "Send"
   - You should receive a response with `memoryId`

3. **Test the Chat Endpoint:**
   - Select the "Chat" request
   - The request body is pre-configured with:
     ```json
     {
       "userId": "u1",
       "query": "What have I told you about myself?"
     }
     ```
   - Click "Send"
   - You should receive an answer based on the ingested memory

### Using cURL

**Ingest:**
```bash
curl -X POST http://localhost:3000/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "u1",
    "text": "Hi I'\''m John from San Jose. Email: john@gmail.com"
  }'
```

**Chat:**
```bash
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "u1",
    "query": "What have I told you about myself?"
  }'
```

### Expected Flow

1. **First, ingest some text** with personal information
   - The system will detect multiple PII types (name, email, phone, location, address, dates, credit cards, SSNs, medical hints, organizations)
   - Detected PII will be tokenized via Skyflow (currently supports: name, email, phone, location)
   - Tokenized text will be stored in Sanity as a memory document
   - Embedding will be generated and stored in Redis for semantic search

2. **Then, ask a question** about the ingested information
   - The system will search for relevant memories
   - Generate an answer using Claude AI
   - Analyze the answer quality
   - Save reflection data

3. **Check the reflection** in the response
   - See which memories were used
   - Review the quality score
   - Identify any missing information

## Features

- 🔒 **Comprehensive PII Protection**: Automatic detection and tokenization of sensitive information including emails, phones, addresses, credit cards, SSNs, dates, medical hints, names, locations, and organizations
- 🧠 **Memory-Based**: Context-aware responses using stored memories
- 🔍 **Semantic Search**: Vector similarity search for relevant memory retrieval
- 🤖 **AI-Powered**: Claude AI for intelligent conversation
- 📊 **Self-Improving**: Reflection system for continuous learning
- 🚀 **Production-Ready**: Error handling, validation, and logging

## Dependencies

- `express` - Web framework
- `@anthropic-ai/sdk` - Claude AI integration
- `openai` - OpenAI embeddings
- `@sanity/client` - Sanity CMS client
- `redis` - Redis client with vector search
- `axios` - HTTP client
- `dotenv` - Environment variable management
- `body-parser` - Request body parsing

## License

ISC

## Support

For issues or questions, please refer to the project documentation or contact the development team.
