import 'dotenv/config';
import app from './app.js';
import { getOidcConfig } from './config/oidc.js';

const port = process.env.PORT || 3000;

try {
  const config = await getOidcConfig();
  console.log('Discovered issuer:', config.serverMetadata().issuer);

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
} catch (error) {
  console.error('Failed to start server:', error);
  process.exit(1);
}
