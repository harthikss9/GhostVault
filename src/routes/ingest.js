const express = require('express');
const router = express.Router();

// Import services
const { detectPII } = require('../utils/detectPII');
const skyflowService = require('../services/skyflow');
const sanityService = require('../services/sanity');
const redisService = require('../services/redis');
const llmService = require('../services/llm');

/**
 * POST /api/ingest
 * Ingests text, detects and tokenizes PII, saves to Sanity, and stores embeddings in Redis
 * 
 * Request body: { userId: string, text: string }
 * Response: { status: "ok", memoryId: string }
 */
router.post('/', async (req, res) => {
  try {
    // Step 1: Get { userId, text } from request
    const { userId, text } = req.body;

    if (!userId || !text) {
      return res.status(400).json({ 
        error: 'userId and text are required' 
      });
    }

    // Step 2: Detect PII fields
    const piiFields = detectPII(text);
    
    // Filter out null values to only tokenize detected PII
    // Note: Skyflow tokenizePII currently supports: name, email, phone, location
    const detectedPII = {};
    if (piiFields.name) detectedPII.name = piiFields.name;
    if (piiFields.email) detectedPII.email = piiFields.email;
    if (piiFields.phone) detectedPII.phone = piiFields.phone;
    if (piiFields.location) detectedPII.location = piiFields.location;
    // Additional PII types detected but not yet tokenized: organization, address, date, creditCard, ssn, medicalHints

    // Step 3: Tokenize PII via Skyflow (if any PII was detected)
    let tokenizedPII = {};
    let textTokenized = text;
    
    if (Object.keys(detectedPII).length > 0) {
      tokenizedPII = await skyflowService.tokenizePII(detectedPII);
      
      // Step 4: Replace PII in text with tokens
      // Create a value-to-token map for replacement
      const valueTokenMap = {};
      Object.values(tokenizedPII).forEach((entry) => {
        if (entry && entry.value && entry.token) {
          valueTokenMap[entry.value] = entry.token;
        }
      });
      
      textTokenized = skyflowService.replacePIIWithTokens(text, valueTokenMap);
    }

    // Step 5: Save tokenized text as memory in Sanity → get memoryId
    const memoryDoc = await sanityService.saveMemory({
      userId,
      textTokenized,
    });
    
    const memoryId = memoryDoc._id;
    if (!memoryId) {
      throw new Error('Failed to get memoryId from Sanity');
    }

    // Step 6: Embed tokenized text → store in Redis with key memoryId
    // Ensure Redis is connected
    if (!redisService.isConnected) {
      await redisService.connect();
    }

    const embedding = await llmService.embedText(textTokenized);
    await redisService.storeEmbedding(memoryId, embedding, userId);

    // Step 7: Return { status: "ok", memoryId }
    res.json({ 
      status: 'ok', 
      memoryId: memoryId 
    });

  } catch (error) {
    console.error('Ingest error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to ingest text' 
    });
  }
});

module.exports = router;

