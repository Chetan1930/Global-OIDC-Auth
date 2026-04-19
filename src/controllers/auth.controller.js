import { getOidcConfig, getRedirectUri, oidc } from '../config/oidc.js';

const LOGIN_SCOPE = 'openid email profile';

function currentUrl(req) {
  return new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`);
}

function toUserSession(claims) {
  return {
    sub: claims.sub,
    email: claims.email,
    emailVerified: claims.email_verified,
    name: claims.name,
    picture: claims.picture,
  };
}

export async function login(req, res, next) {
  try {
    const config = await getOidcConfig();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    const state = oidc.randomState();

    req.session.oidc = {
      codeVerifier,
      state,
    };

    const authorizationUrl = oidc.buildAuthorizationUrl(config, {
      redirect_uri: getRedirectUri(),
      scope: LOGIN_SCOPE,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
    });

    res.redirect(authorizationUrl.href);
  } catch (error) {
    next(error);
  }
}

export async function callback(req, res, next) {
  try {
    const oidcSession = req.session.oidc;

    if (!oidcSession?.codeVerifier || !oidcSession?.state) {
      return res.status(400).send('Login session expired. Please try again.');
    }

    const config = await getOidcConfig();
    const tokens = await oidc.authorizationCodeGrant(config, currentUrl(req), {
      pkceCodeVerifier: oidcSession.codeVerifier,
      expectedState: oidcSession.state,
      idTokenExpected: true,
    });

    const claims = tokens.claims();

    if (!claims?.sub) {
      return res.status(401).send('OIDC provider did not return a valid ID token.');
    }

    req.session.user = toUserSession(claims);
    delete req.session.oidc;

    res.redirect('/profile');
  } catch (error) {
    next(error);
  }
}

export function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie('connect.sid');
    res.redirect('/');
  });
}
