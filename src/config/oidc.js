import * as oidc from 'openid-client';

let configPromise;

function requiredEnv(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function getRedirectUri() {
  return requiredEnv('OIDC_REDIRECT_URI');
}

export async function getOidcConfig() {
  if (!configPromise) {
    configPromise = oidc.discovery(
      new URL(requiredEnv('OIDC_ISSUER')),
      requiredEnv('OIDC_CLIENT_ID'),
      requiredEnv('OIDC_CLIENT_SECRET'),
    );
  }

  return configPromise;
}

export { oidc };
