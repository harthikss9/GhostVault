const express = require('express');
const router = express.Router();

// Import services
const redisService = require('../services/redis');
const sanityService = require('../services/sanity');
const llmService = require('../services/llm');

/**
 * POST /api/chat
 * Answers user queries using relevant memories from vector search
 * 
 * Request body: { userId: string, query: string }
 * Response: { answer: string, reflectionSummary: { usedMemories, score, missingInfo } }
 */
router.post('/', async (req, res) => {
  try {
    // Step 1: Receive { userId, query }
    const { userId, query } = req.body;

    if (!userId || !query) {
      return res.status(400).json({ 
        error: 'userId and query are required' 
      });
    }

    // Step 2: Embed query
    const queryEmbedding = await llmService.embedText(query);

    // Step 3: RedisVL → get top related memoryIds
    // Ensure Redis is connected
    if (!redisService.isConnected) {
      await redisService.connect();
    }

    const topK = 5; // Get top 5 related memories
    // Search without userId filter first (will filter by userId in Sanity)
    const searchResults = await redisService.searchEmbedding(
      null, // Don't filter by userId in Redis - Sanity will filter
      queryEmbedding, 
      topK
    );

    // Extract memory IDs from search results
    const memoryIds = searchResults.map(result => result.memoryId);

    // Step 4: Fetch memory docs from Sanity (which filters by userId)
    let memories = [];
    if (memoryIds.length > 0) {
      const allMemories = await sanityService.getMemoryByIds(memoryIds);
      // Filter by userId in memory (Sanity should already do this, but double-check)
      memories = allMemories.filter(m => m.userId === userId);
    }

    // Step 5: Call LLM answerWithContext(query, memories)
    let answer = '';
    if (memories.length > 0) {
      answer = await llmService.answerWithContext(query, memories);
    } else {
      // No memories found - provide a basic response
      answer = "I don't have any relevant memories to answer your question. Please provide more context or ingest some information first.";
    }

    // Step 6: Generate reflection via reflectOnAnswer()
    const reflection = await llmService.reflectOnAnswer(
      query, 
      memories, 
      answer
    );

    // Step 7: Save reflection to Sanity
    await sanityService.saveReflection({
      userId,
      query,
      usedMemories: reflection.usedMemories,
      score: reflection.score,
      missingInfo: reflection.missingInfo,
    });

    // Step 8: Return { answer, reflectionSummary }
    res.json({
      answer: answer,
      reflectionSummary: {
        usedMemories: reflection.usedMemories,
        score: reflection.score,
        missingInfo: reflection.missingInfo,
      },
    });

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to process chat query' 
    });
  }
});

module.exports = router;

