/**
 * Facebook OAuth Token Exchange Server
 * 
 * This Node.js/Express server handles:
 * 1. Authorization code → Short-lived access token
 * 2. Short-lived token → Long-lived token (60 days)
 * 3. User token → Page access tokens
 * 
 * SECURITY NOTES:
 * - App Secret MUST stay on server - NEVER expose to client
 * - Use HTTPS in production
 * - Implement rate limiting
 * - Add proper error handling
 * - Store tokens securely (consider Redis/database)
 */

require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Facebook App Credentials
const FACEBOOK_APP_ID = process.env.FACEBOOK_APP_ID;
const FACEBOOK_APP_SECRET = process.env.FACEBOOK_APP_SECRET;
const FACEBOOK_REDIRECT_URI = process.env.FACEBOOK_REDIRECT_URI;

// Validate environment variables
if (!FACEBOOK_APP_ID || !FACEBOOK_APP_SECRET) {
  console.error('❌ Missing Facebook credentials in .env file');
  console.error('Please create a .env file based on .env.example');
  process.exit(1);
}

// Middleware
app.use(cors()); // Enable CORS for all routes (restrict in production!)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// ==================== Health Check ====================

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Facebook OAuth Token Server',
    endpoints: {
      '/auth/callback': 'Exchange authorization code for access token',
      '/token/extend': 'Exchange short-lived token for long-lived token',
      '/pages': 'Get user\'s Facebook pages and page tokens'
    }
  });
});

// ==================== Token Exchange Endpoints ====================

/**
 * Exchange authorization code for short-lived access token
 * 
 * POST /auth/callback
 * Body: { code: "AUTH_CODE" }
 * 
 * Returns: { access_token, token_type, expires_in }
 */
app.post('/auth/callback', async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        error: 'missing_code',
        message: 'Authorization code is required'
      });
    }

    console.log('🔄 Exchanging authorization code for access token...');

    // Exchange code for token
    const tokenUrl = 'https://graph.facebook.com/v18.0/oauth/access_token';
    const response = await axios.get(tokenUrl, {
      params: {
        client_id: FACEBOOK_APP_ID,
        redirect_uri: FACEBOOK_REDIRECT_URI,
        client_secret: FACEBOOK_APP_SECRET,
        code: code
      }
    });

    const { access_token, token_type, expires_in } = response.data;

    console.log('✅ Access token obtained');
    console.log(`Token: ${access_token.substring(0, 20)}...`);
    console.log(`Expires in: ${expires_in} seconds`);

    res.json({
      access_token,
      token_type: token_type || 'bearer',
      expires_in
    });

  } catch (error) {
    console.error('❌ Token exchange error:', error.response?.data || error.message);
    
    res.status(error.response?.status || 500).json({
      error: 'token_exchange_failed',
      message: error.response?.data?.error?.message || error.message,
      details: error.response?.data
    });
  }
});

/**
 * Exchange short-lived token for long-lived token (60 days)
 * 
 * POST /token/extend
 * Body: { short_token: "SHORT_LIVED_TOKEN" }
 * 
 * Returns: { access_token, token_type, expires_in }
 */
app.post('/token/extend', async (req, res) => {
  try {
    const { short_token } = req.body;

    if (!short_token) {
      return res.status(400).json({
        error: 'missing_token',
        message: 'Short-lived token is required'
      });
    }

    console.log('🔄 Extending token to long-lived...');

    // Exchange short-lived for long-lived token
    const tokenUrl = 'https://graph.facebook.com/v18.0/oauth/access_token';
    const response = await axios.get(tokenUrl, {
      params: {
        grant_type: 'fb_exchange_token',
        client_id: FACEBOOK_APP_ID,
        client_secret: FACEBOOK_APP_SECRET,
        fb_exchange_token: short_token
      }
    });

    const { access_token, token_type, expires_in } = response.data;

    console.log('✅ Long-lived token obtained');
    console.log(`Token: ${access_token.substring(0, 20)}...`);
    console.log(`Expires in: ${expires_in} seconds (~${Math.floor(expires_in / 86400)} days)`);

    res.json({
      access_token,
      token_type: token_type || 'bearer',
      expires_in
    });

  } catch (error) {
    console.error('❌ Token extension error:', error.response?.data || error.message);
    
    res.status(error.response?.status || 500).json({
      error: 'token_extension_failed',
      message: error.response?.data?.error?.message || error.message,
      details: error.response?.data
    });
  }
});

/**
 * Get user's Facebook pages and page access tokens
 * 
 * GET /pages?user_token=USER_ACCESS_TOKEN
 * 
 * Returns: { data: [{ id, name, access_token, category, tasks }] }
 */
app.get('/pages', async (req, res) => {
  try {
    const { user_token } = req.query;

    if (!user_token) {
      return res.status(400).json({
        error: 'missing_token',
        message: 'User access token is required'
      });
    }

    console.log('🔄 Fetching user pages...');

    // Get user's pages
    const pagesUrl = 'https://graph.facebook.com/v18.0/me/accounts';
    const response = await axios.get(pagesUrl, {
      params: {
        access_token: user_token,
        fields: 'id,name,access_token,category,tasks'
      }
    });

    const pages = response.data.data || [];

    console.log(`✅ Found ${pages.length} page(s)`);
    pages.forEach((page, index) => {
      console.log(`${index + 1}. ${page.name} (ID: ${page.id})`);
    });

    res.json({
      data: pages,
      count: pages.length
    });

  } catch (error) {
    console.error('❌ Pages fetch error:', error.response?.data || error.message);
    
    res.status(error.response?.status || 500).json({
      error: 'pages_fetch_failed',
      message: error.response?.data?.error?.message || error.message,
      details: error.response?.data
    });
  }
});

/**
 * Debug access token (check validity and permissions)
 * 
 * GET /token/debug?input_token=TOKEN_TO_DEBUG
 * 
 * Returns: Token metadata (scopes, user_id, expires_at, etc.)
 */
app.get('/token/debug', async (req, res) => {
  try {
    const { input_token } = req.query;

    if (!input_token) {
      return res.status(400).json({
        error: 'missing_token',
        message: 'Token to debug is required'
      });
    }

    console.log('🔍 Debugging access token...');

    // Create app access token
    const appAccessToken = `${FACEBOOK_APP_ID}|${FACEBOOK_APP_SECRET}`;

    // Debug token
    const debugUrl = 'https://graph.facebook.com/v18.0/debug_token';
    const response = await axios.get(debugUrl, {
      params: {
        input_token: input_token,
        access_token: appAccessToken
      }
    });

    const tokenData = response.data.data;

    console.log('✅ Token debug info:');
    console.log(`Valid: ${tokenData.is_valid}`);
    console.log(`User ID: ${tokenData.user_id}`);
    console.log(`Scopes: ${tokenData.scopes?.join(', ')}`);
    console.log(`Expires: ${new Date(tokenData.expires_at * 1000).toISOString()}`);

    res.json(tokenData);

  } catch (error) {
    console.error('❌ Token debug error:', error.response?.data || error.message);
    
    res.status(error.response?.status || 500).json({
      error: 'token_debug_failed',
      message: error.response?.data?.error?.message || error.message,
      details: error.response?.data
    });
  }
});

// ==================== Error Handling ====================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'not_found',
    message: 'Endpoint not found',
    availableEndpoints: [
      '/auth/callback',
      '/token/extend',
      '/pages',
      '/token/debug'
    ]
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('💥 Unhandled error:', err);
  res.status(500).json({
    error: 'internal_server_error',
    message: err.message
  });
});

// ==================== Start Server ====================

app.listen(PORT, () => {
  console.log('═══════════════════════════════════════');
  console.log('🚀 Facebook OAuth Token Server');
  console.log('═══════════════════════════════════════');
  console.log(`📡 Server running on http://localhost:${PORT}`);
  console.log(`🔑 App ID: ${FACEBOOK_APP_ID}`);
  console.log(`📍 Redirect URI: ${FACEBOOK_REDIRECT_URI}`);
  console.log('═══════════════════════════════════════');
  console.log('\nAvailable endpoints:');
  console.log('  POST /auth/callback  - Exchange code for token');
  console.log('  POST /token/extend   - Extend token lifetime');
  console.log('  GET  /pages          - Get user pages');
  console.log('  GET  /token/debug    - Debug token');
  console.log('═══════════════════════════════════════\n');
});

module.exports = app;

