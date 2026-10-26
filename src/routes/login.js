import rateLimit from 'express-rate-limit';
import CustomRouter from './customRouter.js';
import {
  clearSessionCookie,
  passwordMatches,
  setSessionCookie,
  COOKIE_NAME,
  verifySession,
} from '../utils/auth.js';

// Freno a fuerza bruta (por instancia en serverless; la contraseña debe ser larga igualmente).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos, esperá unos minutos' },
});

class LoginRoutes extends CustomRouter {
  init() {
    this.get('/', async (req, res) => {
      if (verifySession(req.cookies?.[COOKIE_NAME])) return res.redirect('/dashboard');
      res.render('login');
    });
    this.post('/', loginLimiter, async (req, res) => {
      if (!passwordMatches(req.body?.password)) {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
      }
      setSessionCookie(res);
      res.json({ message: 'Login successful' });
    });
    this.post('/logout', async (req, res) => {
      clearSessionCookie(res);
      res.json({ message: 'Sesión cerrada' });
    });
    this.get('/status', async (req, res) => {
      res.json({ status: 'Server is running' });
    });
  }
}

export default LoginRoutes;
