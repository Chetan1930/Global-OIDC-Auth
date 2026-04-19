# Global Auth

Simple Express app that uses OpenID Connect (OIDC) login with an external identity provider such as Google or Auth0.

The app does not handle passwords itself. It redirects the user to the OIDC provider, receives a temporary authorization code, exchanges that code for tokens on the backend, reads the verified ID token claims, and stores the user profile in an Express session.

## What This App Does

This project implements the Authorization Code flow with PKCE:

```text
User visits /profile
  -> app sees no session
  -> app redirects to /login
  -> /login redirects to Google/Auth0
  -> user logs in with provider
  -> provider redirects back to /callback?code=...
  -> backend exchanges code for tokens
  -> backend reads ID token claims
  -> backend stores req.session.user
  -> user can access /profile
```

## Important Idea

Your app is not authenticating the user directly.

The OIDC provider handles authentication. Your app only:

- redirects the user to the provider
- receives the callback
- exchanges the authorization code for tokens
- verifies and reads the ID token through `openid-client`
- creates a local session for your app

## Project Structure

```text
project-root/
|
|-- src/
|   |-- config/
|   |   `-- oidc.js
|   |
|   |-- controllers/
|   |   `-- auth.controller.js
|   |
|   |-- middleware/
|   |   `-- auth.middleware.js
|   |
|   |-- routes/
|   |   `-- auth.routes.js
|   |
|   |-- app.js
|   `-- server.js
|
|-- .env
|-- .gitignore
|-- package.json
`-- README.md
```

## File Responsibilities

### `src/config/oidc.js`

Handles OIDC provider setup.

It:

- reads OIDC environment variables
- discovers the provider metadata from `OIDC_ISSUER`
- creates and caches the `openid-client` configuration
- exports the OIDC helper functions used by the auth controller

### `src/controllers/auth.controller.js`

Contains the auth flow logic.

It handles:

- `login`
- `callback`
- `logout`

During login, it generates:

- PKCE code verifier
- PKCE code challenge
- state value

The verifier and state are stored in the session so they can be checked when the provider redirects back to `/callback`.

### `src/routes/auth.routes.js`

Defines the auth routes:

```text
GET  /login
GET  /callback
GET  /logout
POST /logout
```

### `src/middleware/auth.middleware.js`

Defines `requireAuth`.

Protected routes use this middleware to check whether the user has a session:

```js
export function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }

  next();
}
```

### `src/app.js`

Creates the Express app.

It:

- configures URL-encoded request parsing
- configures `express-session`
- registers auth routes
- defines `/`
- defines protected `/profile`
- handles errors

### `src/server.js`

Starts the server.

It:

- loads `.env`
- initializes OIDC discovery
- starts Express on `PORT`

## Environment Variables

Create a `.env` file in the project root:

```env
PORT=3000

OIDC_CLIENT_ID=your-client-id
OIDC_CLIENT_SECRET=your-client-secret
OIDC_REDIRECT_URI=http://localhost:3000/callback

OIDC_ISSUER=https://accounts.google.com
SESSION_SECRET=replace-this-with-a-long-random-secret
```

### Variable Meaning

`PORT`

The local port your Express server runs on.

`OIDC_CLIENT_ID`

The client ID from your OIDC provider.

`OIDC_CLIENT_SECRET`

The client secret from your OIDC provider. Keep this private. Do not commit it.

`OIDC_REDIRECT_URI`

The callback URL registered with your provider. For local development:

```text
http://localhost:3000/callback
```

`OIDC_ISSUER`

The provider issuer URL.

For Google:

```text
https://accounts.google.com
```

`SESSION_SECRET`

Secret used to sign the session cookie. Use a long random value in real projects.

## Google Setup

In Google Cloud Console:

1. Create or select a project.
2. Configure the OAuth consent screen.
3. Create OAuth client credentials.
4. Choose a Web application client.
5. Add this authorized redirect URI:

```text
http://localhost:3000/callback
```

6. Copy the client ID and client secret into `.env`.

## Install Dependencies

```bash
npm install
```

## Run The App

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

To test the protected route directly:

```text
http://localhost:3000/profile
```

If you are not logged in, the app redirects you to `/login`.

## Test / Syntax Check

```bash
npm test
```

This currently runs Node syntax checks for all app files.

## Routes

### `GET /`

Home page.

If logged in, redirects to `/profile`.

If not logged in, shows a login link.

### `GET /login`

Starts the OIDC login flow.

This route:

- creates PKCE values
- creates a state value
- stores them in the session
- redirects to the provider authorization page

### `GET /callback`

Handles the provider redirect.

This route:

- checks the stored PKCE verifier and state
- exchanges the temporary code for tokens
- reads ID token claims
- stores a safe user object in `req.session.user`
- redirects to `/profile`

### `GET /profile`

Protected page.

Requires:

```js
req.session.user
```

If no user session exists, the user is redirected to `/login`.

### `POST /logout`

Destroys the session and redirects to `/`.

### `GET /logout`

Also destroys the session. This is included for convenience while learning, but `POST /logout` is better for real apps.

## What Gets Stored In Session

After login, the app stores:

```js
req.session.user = {
  sub,
  email,
  emailVerified,
  name,
  picture,
};
```

The app does not store the user's password. It never sees the password.

## Why PKCE And State Matter

PKCE protects the authorization code exchange. The app creates a secret `codeVerifier`, sends only its challenge to the provider, and later proves it still has the verifier when exchanging the code.

State protects the redirect flow from callback tampering. The state sent during `/login` must match the state received during `/callback`.

## Current Dependencies

- `express`
- `express-session`
- `dotenv`
- `openid-client`

## Production Notes

Before using this in production:

- use a persistent session store instead of the default memory store
- use HTTPS
- set a strong `SESSION_SECRET`
- set secure cookie settings
- keep `.env` out of git
- validate provider configuration carefully
- consider provider logout if you want to sign the user out from the identity provider too

## Mental Model

```text
Your App:
  "I need to know who this user is."

OIDC Provider:
  "I authenticated them. Here is a verified identity token."

Your App:
  "Great. I will create my own app session now."
```

