import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import config from './config.js';

export const COOKIE_NAME = 'moval_auth';

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

// Comparación en tiempo constante: se comparan hashes de igual largo.
export function passwordMatches(candidate) {
  if (typeof candidate !== 'string' || candidate.length === 0) return false;
  return crypto.timingSafeEqual(digest(candidate), digest(config.movalPass));
}

export function signSession() {
  return jwt.sign({ role: 'admin' }, config.secret, {
    algorithm: 'HS256',
    expiresIn: `${config.sessionHours}h`,
  });
}

export function verifySession(token) {
  try {
    return jwt.verify(token, config.secret, { algorithms: ['HS256'] }).role === 'admin';
  } catch {
    return false;
  }
}

export const cookieOptions = {
  httpOnly: true,
  secure: config.isProd,
  sameSite: 'strict',
  path: '/',
};

export function setSessionCookie(res) {
  res.cookie(COOKIE_NAME, signSession(), {
    ...cookieOptions,
    maxAge: config.sessionHours * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}
