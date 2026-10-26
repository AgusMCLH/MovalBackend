import { COOKIE_NAME, verifySession } from '../utils/auth.js';

const isAuthenticated = (req) => verifySession(req.cookies?.[COOKIE_NAME]);

// Para endpoints JSON: responde 401.
export function requireAuth(req, res, next) {
  if (!isAuthenticated(req)) return res.status(401).json({ error: 'No autorizado' });
  next();
}

// Para páginas HTML: redirige al login.
export function requirePageAuth(req, res, next) {
  if (!isAuthenticated(req)) return res.redirect('/login');
  next();
}
