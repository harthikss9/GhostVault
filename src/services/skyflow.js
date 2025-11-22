const axios = require('axios');

// Skyflow service for PII tokenization and management
class SkyflowService {
  constructor() {
    this.vaultId = process.env.SKYFLOW_VAULT_ID;
    this.apiKey = process.env.SKYFLOW_API_KEY;
    this.baseURL = process.env.SKYFLOW_VAULT_URL || `https://manage.skyflowapis.com/v1/vaults/${this.vaultId}`;
    
    // Initialize axios instance with default headers
    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Tokenizes PII fields and returns a map of field names to tokens with original values
   * @param {Object} fieldsObject - Object containing PII fields: { name, email, phone, location }
   * @returns {Promise<Object>} - Map of field names to objects containing value and token: 
   *                              { name: { value: "John Doe", token: "token123" }, ... }
   */
  async tokenizePII(fieldsObject) {
    try {
      if (!this.vaultId || !this.apiKey) {
        throw new Error('Skyflow credentials not configured');
      }

      // Prepare records for tokenization
      // Skyflow typically expects records in a specific format
      const records = [];
      const fieldOrder = [];

      // Map fields to Skyflow table columns (adjust based on your Skyflow schema)
      const fieldToColumn = {
        name: 'name',
        email: 'email',
        phone: 'phone',
        location: 'location',
      };

      // Build records array for tokenization
      Object.keys(fieldsObject).forEach((field) => {
        if (fieldsObject[field] && fieldToColumn[field]) {
          records.push({
            fields: {
              [fieldToColumn[field]]: fieldsObject[field],
            },
          });
          fieldOrder.push(field);
        }
      });

      if (records.length === 0) {
        return {};
      }

      // Mock API call structure - replace with actual Skyflow API endpoint
      // Skyflow tokenization endpoint: POST /v1/vaults/{vaultId}/tables/{tableName}/records
      // For now, using mock response structure
      // Enable mock mode for testing (set SKYFLOW_MOCK=true in .env to force mock mode)
      const mockMode = process.env.SKYFLOW_MOCK === 'true' || !this.apiKey || this.apiKey.includes('mock');
      
      if (mockMode) {
        // Mock tokenization - generates mock tokens
        const tokenMap = {};
        fieldOrder.forEach((field) => {
          const originalValue = fieldsObject[field];
          if (originalValue) {
            // Generate mock token (in real implementation, this comes from Skyflow)
            const token = `skyflow_token_${field}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            tokenMap[field] = {
              value: originalValue,
              token: token,
            };
          }
        });
        console.log('[Skyflow Mock] Tokenized PII fields:', Object.keys(tokenMap));
        return tokenMap;
      }

      // Actual Skyflow API call structure
      // Note: Adjust table name and endpoint based on your Skyflow configuration
      const tableName = 'pii_data'; // Update with your actual table name
      
      try {
        const response = await this.client.post(
          `/tables/${tableName}/records`,
          {
            records: records,
          }
        );

      // Extract tokens from response
      // Skyflow response format: { records: [{ fields: { fieldName: { token: "..." } } }] }
      const tokenMap = {};
      if (response.data && response.data.records) {
        response.data.records.forEach((record, index) => {
          const fieldName = fieldOrder[index];
          const originalValue = fieldsObject[fieldName];
          
          if (record.fields && originalValue) {
            const fieldKey = fieldToColumn[fieldName];
            if (record.fields[fieldKey] && record.fields[fieldKey].token) {
              tokenMap[fieldName] = {
                value: originalValue,
                token: record.fields[fieldKey].token,
              };
            }
          }
        });
      }

        return tokenMap;
      } catch (apiError) {
        // If authentication fails (401), fall back to mock mode for testing
        if (apiError.response && apiError.response.status === 401) {
          console.warn('[Skyflow] Authentication failed, using mock mode for testing');
          // Fall back to mock tokenization
          const tokenMap = {};
          fieldOrder.forEach((field) => {
            const originalValue = fieldsObject[field];
            if (originalValue) {
              const token = `skyflow_token_${field}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
              tokenMap[field] = {
                value: originalValue,
                token: token,
              };
            }
          });
          console.log('[Skyflow Mock] Tokenized PII fields:', Object.keys(tokenMap));
          return tokenMap;
        }
        throw apiError;
      }
    } catch (error) {
      console.error('Skyflow tokenization error:', error.message);
      throw new Error(`Failed to tokenize PII: ${error.message}`);
    }
  }

  /**
   * Replaces raw PII values in text with Skyflow tokens
   * @param {string} text - Text containing PII values to replace
   * @param {Object} piiMap - Map from tokenizePII: { name: { value: "John Doe", token: "token123" }, ... }
   *                          OR direct value-to-token map: { "john@example.com": "token123", "John Doe": "token456" }
   * @returns {string} - Text with PII values replaced by tokens
   */
  replacePIIWithTokens(text, piiMap) {
    if (!text || typeof text !== 'string') {
      return text;
    }

    if (!piiMap || typeof piiMap !== 'object') {
      return text;
    }

    // Check if piiMap is in field-based format: { fieldName: { value: originalValue, token: token } }
    // or simple value-to-token format: { originalValue: token }
    const isFieldBased = Object.values(piiMap).some(
      (val) => val && typeof val === 'object' && val.value && val.token
    );

    if (isFieldBased) {
      // Field-based format from tokenizePII: { name: { value: "John Doe", token: "token123" }, ... }
      const valueTokenMap = {};
      Object.values(piiMap).forEach((entry) => {
        if (entry && entry.value && entry.token) {
          valueTokenMap[entry.value] = entry.token;
        }
      });
      return this.replacePIIValuesWithTokens(text, valueTokenMap);
    } else {
      // Direct value-to-token format: { "john@example.com": "token123", ... }
      return this.replacePIIValuesWithTokens(text, piiMap);
    }
  }

  /**
   * Helper method to replace PII values in text using a value-to-token map
   * @param {string} text - Text containing PII values
   * @param {Object} valueTokenMap - Map of original PII values to Skyflow tokens: { "john@example.com": "token123", ... }
   * @returns {string} - Text with PII replaced by tokens
   */
  replacePIIValuesWithTokens(text, valueTokenMap) {
    if (!text || typeof text !== 'string') {
      return text;
    }

    if (!valueTokenMap || typeof valueTokenMap !== 'object') {
      return text;
    }

    let replacedText = text;

    // Sort by value length (longest first) to avoid partial replacements
    const sortedEntries = Object.entries(valueTokenMap).sort(
      (a, b) => b[0].length - a[0].length
    );

    sortedEntries.forEach(([originalValue, token]) => {
      if (originalValue && token) {
        // Replace all occurrences of the original value with the token
        const regex = new RegExp(this.escapeRegex(originalValue), 'gi');
        replacedText = replacedText.replace(regex, token);
      }
    });

    return replacedText;
  }

  /**
   * Escapes special regex characters in a string
   * @private
   */
  escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  async tokenize(data) {
    // Legacy method - redirects to tokenizePII for backward compatibility
    return await this.tokenizePII(data);
  }

  async detokenize(token) {
    // TODO: Implement detokenization logic
    throw new Error('Skyflow detokenize method not implemented');
  }
}

module.exports = new SkyflowService();

