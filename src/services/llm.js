const Anthropic = require('@anthropic-ai/sdk');
const OpenAI = require('openai');

// LLM service for AI interactions using Claude
class LLMService {
  constructor() {
    // Claude client
    this.claudeClient = new Anthropic({
      apiKey: process.env.CLAUDE_API_KEY || process.env.OPENAI_API_KEY, // Use CLAUDE_API_KEY, fallback to OPENAI_API_KEY for compatibility
    });

    // OpenAI client for embeddings (Claude doesn't provide embeddings)
    this.openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_EMBEDDING_KEY,
    });
  }

  /**
   * Generates embedding vector for text
   * Note: Claude doesn't provide embeddings, so we use OpenAI for this
   * @param {string} text - Text to embed
   * @returns {Promise<number[]>} - Embedding vector
   */
  async embedText(text) {
    try {
      if (!text || typeof text !== 'string') {
        throw new Error('Text is required');
      }

      const response = await this.openaiClient.embeddings.create({
        model: 'text-embedding-ada-002',
        input: text,
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('Embedding Error:', error);
      throw new Error(`Failed to generate embedding: ${error.message}`);
    }
  }

  /**
   * Answers a query using provided memory context
   * @param {string} query - User query
   * @param {Array} memories - Array of memory objects with text/content
   * @returns {Promise<string>} - LLM response
   */
  async answerWithContext(query, memories) {
    try {
      if (!query || typeof query !== 'string') {
        throw new Error('Query is required');
      }

      if (!memories || !Array.isArray(memories)) {
        throw new Error('Memories must be an array');
      }

      // Build context from memories
      const contextText = memories
        .map((memory, index) => {
          const content = memory.rawTextTokenized || memory.text || memory.content || '';
          return `Memory ${index + 1}: ${content}`;
        })
        .join('\n\n');

      const systemPrompt = `You are a helpful assistant with access to the user's memories. 
Use the provided memories to answer questions accurately and helpfully. 
If the memories don't contain enough information to answer the question, say so honestly.
Only use information from the provided memories.
Respond in plain text format - do not use markdown formatting, asterisks, or special characters.`;

      const userMessage = `Context from memories:\n${contextText}\n\nUser question: ${query}`;

      const message = await this.claudeClient.messages.create({
        model: 'claude-sonnet-4-5',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: userMessage,
          },
        ],
      });

      // Extract text content from Claude's response
      const content = message.content.find((block) => block.type === 'text');
      return content ? content.text : '';
    } catch (error) {
      console.error('Claude API Error:', error);
      throw new Error(`Failed to generate answer: ${error.message}`);
    }
  }

  /**
   * Reflects on the answer and determines which memories were used, quality score, and missing info
   * @param {string} query - Original user query
   * @param {Array} memories - Array of memory objects that were available
   * @param {string} answer - The answer that was provided
   * @returns {Promise<Object>} - { usedMemories: string[], score: number, missingInfo: string|null }
   */
  async reflectOnAnswer(query, memories, answer) {
    try {
      if (!query || !answer || !memories) {
        throw new Error('query, answer, and memories are required');
      }

      // Build memory list with indices
      const memoryList = memories
        .map((memory, index) => {
          const content = memory.rawTextTokenized || memory.text || memory.content || '';
          const memoryId = memory._id || memory.id || `memory_${index}`;
          return `[${index}] Memory ID: ${memoryId}\nContent: ${content}`;
        })
        .join('\n\n');

      const reflectionPrompt = `You are analyzing how well an AI assistant answered a question using provided memories.

Original Query: ${query}

Available Memories:
${memoryList}

Answer Provided:
${answer}

Analyze the answer and provide:
1. Which memory indices (0-based) were actually used or relevant to the answer. Return as a JSON array of numbers.
2. A quality score from 0-100 indicating how well the answer addressed the query using the available memories.
3. Any missing information that would have helped provide a better answer, or null if the answer was complete.

Respond in JSON format:
{
  "usedMemories": [0, 1, 2],
  "score": 85,
  "missingInfo": "Information about X would have been helpful" or null
}`;

      const message = await this.claudeClient.messages.create({
        model: 'claude-sonnet-4-5',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: reflectionPrompt,
          },
        ],
      });

      // Extract text content
      const content = message.content.find((block) => block.type === 'text');
      const responseText = content ? content.text : '';

      // Parse JSON response
      try {
        // Extract JSON from response (might have markdown code blocks or extra text)
        let jsonText = responseText.trim();
        
        // Remove markdown code blocks
        if (jsonText.includes('```')) {
          const codeBlockMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
          if (codeBlockMatch) {
            jsonText = codeBlockMatch[1].trim();
          } else {
            jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          }
        }
        
        // Try to extract JSON object if there's extra text
        const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          jsonText = jsonMatch[0];
        }

        const reflection = JSON.parse(jsonText);

        // Validate and format response
        return {
          usedMemories: Array.isArray(reflection.usedMemories)
            ? reflection.usedMemories.map((idx) => {
                // Return memory IDs if available, otherwise indices
                const memory = memories[idx];
                return memory?._id || memory?.id || `memory_${idx}`;
              })
            : [],
          score: typeof reflection.score === 'number' ? Math.max(0, Math.min(100, reflection.score)) : 50,
          missingInfo: reflection.missingInfo || null,
        };
      } catch (parseError) {
        console.error('Failed to parse reflection response:', parseError);
        // Fallback: return default structure
        return {
          usedMemories: [],
          score: 50,
          missingInfo: 'Unable to analyze reflection',
        };
      }
    } catch (error) {
      console.error('Reflection Error:', error);
      throw new Error(`Failed to reflect on answer: ${error.message}`);
    }
  }

  // Legacy methods for backward compatibility
  async chat(messages, options = {}) {
    try {
      // Convert OpenAI format messages to Claude format
      const systemMessage = messages.find((m) => m.role === 'system');
      const userMessages = messages.filter((m) => m.role !== 'system');

      const claudeMessages = userMessages.map((msg) => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content,
      }));

      const message = await this.claudeClient.messages.create({
        model: options.model || 'claude-sonnet-4-5',
        max_tokens: options.max_tokens || 1024,
        system: systemMessage?.content,
        messages: claudeMessages,
      });

      const content = message.content.find((block) => block.type === 'text');
      return content ? content.text : '';
    } catch (error) {
      console.error('Claude API Error:', error);
      throw error;
    }
  }

  async generateEmbedding(text) {
    // Alias for embedText
    return await this.embedText(text);
  }
}

module.exports = new LLMService();

