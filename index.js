require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');

// Load environment variables
const {
  SKYFLOW_VAULT_ID,
  SKYFLOW_API_KEY,
  SANITY_PROJECT_ID,
  SANITY_DATASET,
  SANITY_TOKEN,
  REDIS_URL,
  CLAUDE_API_KEY,
  OPENAI_EMBEDDING_KEY,
} = process.env;

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
const ingestRoutes = require('./src/routes/ingest');
const chatRoutes = require('./src/routes/chat');

app.use('/ingest', ingestRoutes);
app.use('/chat', chatRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'GhostVault AI API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      ingest: 'POST /ingest',
      chat: 'POST /chat'
    },
    documentation: 'See README.md for API usage'
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Ghost Vault API is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;

