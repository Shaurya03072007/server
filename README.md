# Facebook OAuth Token Exchange Server

This is a minimal Node.js/Express server that handles Facebook OAuth token operations.

## Features

- ✅ Exchange authorization code for access token
- ✅ Extend short-lived tokens to long-lived tokens (60 days)
- ✅ Fetch user's Facebook pages and page tokens
- ✅ Debug access tokens

## Setup

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Facebook credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
FACEBOOK_APP_ID=123456789012345
FACEBOOK_APP_SECRET=abcdef1234567890abcdef1234567890
FACEBOOK_REDIRECT_URI=https://yourdomain.com/auth/callback
PORT=3000
```

⚠️ **Security**: NEVER commit your `.env` file to version control!

### 3. Run the Server

**Development mode (with auto-reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will start on `http://localhost:3000`.

## API Endpoints

### 1. Exchange Authorization Code

Exchange an authorization code for a short-lived access token.

**POST** `/auth/callback`

**Body:**
```json
{
  "code": "AUTHORIZATION_CODE_FROM_OAUTH"
}
```

**Response:**
```json
{
  "access_token": "short_lived_token...",
  "token_type": "bearer",
  "expires_in": 5183999
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/auth/callback \
  -H "Content-Type: application/json" \
  -d '{"code":"YOUR_AUTH_CODE"}'
```

---

### 2. Extend Token to Long-Lived

Exchange a short-lived token for a long-lived token (60 days).

**POST** `/token/extend`

**Body:**
```json
{
  "short_token": "SHORT_LIVED_TOKEN"
}
```

**Response:**
```json
{
  "access_token": "long_lived_token...",
  "token_type": "bearer",
  "expires_in": 5183999
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/token/extend \
  -H "Content-Type: application/json" \
  -d '{"short_token":"YOUR_SHORT_TOKEN"}'
```

---

### 3. Get User's Facebook Pages

Fetch all pages the user manages, including page access tokens.

**GET** `/pages?user_token=USER_ACCESS_TOKEN`

**Response:**
```json
{
  "data": [
    {
      "id": "123456789",
      "name": "My Page",
      "access_token": "page_token...",
      "category": "Media/News Company",
      "tasks": ["MANAGE", "CREATE_CONTENT"]
    }
  ],
  "count": 1
}
```

**cURL Example:**
```bash
curl "http://localhost:3000/pages?user_token=YOUR_USER_TOKEN"
```

---

### 4. Debug Access Token

Check token validity, permissions, and expiration.

**GET** `/token/debug?input_token=TOKEN_TO_DEBUG`

**Response:**
```json
{
  "app_id": "123456789012345",
  "type": "USER",
  "application": "Your App Name",
  "expires_at": 1735689600,
  "is_valid": true,
  "scopes": [
    "email",
    "public_profile",
    "publish_video",
    "pages_manage_posts"
  ],
  "user_id": "987654321"
}
```

**cURL Example:**
```bash
curl "http://localhost:3000/token/debug?input_token=YOUR_TOKEN"
```

---

## Integration with Android Client

### Option 1: Implicit Flow (Testing Only)

For quick testing, use implicit flow to get access token directly:

1. Android app opens Facebook OAuth with `response_type=token`
2. Facebook redirects to app with `#access_token=...` in fragment
3. Android app extracts token and uses it directly

⚠️ **Not recommended for production** - tokens are exposed in URL.

### Option 2: Authorization Code Flow (Production)

Recommended secure flow:

1. Android app opens Facebook OAuth with `response_type=code`
2. Facebook redirects to app with `?code=...` in query
3. Android app sends code to your server's `/auth/callback` endpoint
4. Server exchanges code for token using App Secret
5. Server returns token to Android app

**Android → Server:**
```kotlin
val code = "code_from_facebook"
val response = retrofit.post("/auth/callback") {
    body = JsonObject().apply {
        addProperty("code", code)
    }
}
val accessToken = response.access_token
```

### Extend Token

After getting a short-lived token, extend it:

```kotlin
val response = retrofit.post("/token/extend") {
    body = JsonObject().apply {
        addProperty("short_token", shortToken)
    }
}
val longLivedToken = response.access_token
```

---

## Production Deployment Checklist

- [ ] Use HTTPS (SSL/TLS certificate)
- [ ] Implement rate limiting (e.g., `express-rate-limit`)
- [ ] Add request validation (e.g., `express-validator`)
- [ ] Use environment-specific configs (dev/staging/prod)
- [ ] Implement proper logging (e.g., Winston)
- [ ] Add authentication for server endpoints
- [ ] Store tokens securely (Redis/database with encryption)
- [ ] Add monitoring and alerts
- [ ] Implement CORS whitelist (don't use `cors()` for all origins)
- [ ] Add security headers (e.g., `helmet`)
- [ ] Handle token refresh logic
- [ ] Add retry logic for Facebook API calls

---

## Security Best Practices

1. **Never expose App Secret** - Keep it only on the server
2. **Use HTTPS** - Encrypt all traffic in production
3. **Validate inputs** - Sanitize all user inputs
4. **Rate limiting** - Prevent abuse and DoS attacks
5. **Token storage** - Use secure storage (encrypted database/Redis)
6. **Access control** - Implement proper authentication/authorization
7. **Logging** - Log all token operations for auditing
8. **Error handling** - Don't leak sensitive info in error messages

---

## Troubleshooting

### Error: "Invalid OAuth access token"

- Token expired → Use `/token/extend` to get long-lived token
- Invalid token → Check if token is valid using `/token/debug`
- Wrong app → Verify App ID matches the app that issued the token

### Error: "Invalid redirect_uri"

- Ensure `FACEBOOK_REDIRECT_URI` in `.env` matches the one in Facebook Developer Console
- Redirect URI must be HTTPS (or localhost for testing)

### Error: "Missing permissions"

- User hasn't granted required permissions (`publish_video`, etc.)
- App is in Development mode → Add user as Test User
- Permissions require App Review for Live mode

---

## Resources

- [Facebook OAuth Documentation](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow)
- [Facebook Access Tokens](https://developers.facebook.com/docs/facebook-login/guides/access-tokens)
- [Facebook Live API](https://developers.facebook.com/docs/live-video-api)
- [Graph API Explorer](https://developers.facebook.com/tools/explorer/)

---

## License

MIT

