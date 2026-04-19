import express from 'express';
import session from 'express-session';
import authRoutes from './routes/auth.routes.js';
import { requireAuth } from './middleware/auth.middleware.js';

const app = express();

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-only-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }),
);

app.use(authRoutes);

app.get('/', (req, res) => {
  if (req.session.user) {
    return res.redirect('/profile');
  }

  res.send(`
    <h1>Global Auth</h1>
    <p>Let your OIDC provider handle login.</p>
    <a href="/login">Login with Google</a>
  `);
});

app.get('/profile', requireAuth, (req, res) => {
  const { user } = req.session;
  const userJson = escapeHtml(JSON.stringify(user, null, 2));
  const picture = user.picture ? escapeHtml(user.picture) : '';

  res.send(`
    <h1>Profile</h1>
    ${picture ? `<img src="${picture}" alt="" width="80" height="80">` : ''}
    <pre>${userJson}</pre>
    <form method="post" action="/logout">
      <button type="submit">Logout</button>
    </form>
  `);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Authentication error. Check the server logs.');
});

export default app;
