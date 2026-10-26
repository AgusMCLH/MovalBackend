import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// En Vercel las variables ya vienen inyectadas; los archivos solo existen en local.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({
  // dotenv no pisa lo ya cargado: el primer archivo manda. mongo.env queda como respaldo legacy.
  path: [path.join(root, 'envs', 'appCredential.env'), path.join(root, 'envs', 'mongo.env')],
  quiet: true,
});

const required = ['MONGODB_URI', 'SECRET', 'MOVAL_PASS', 'CAMP_YEAR'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Faltan variables de entorno: ${missing.join(', ')}`);
}

const campYear = Number(process.env.CAMP_YEAR);
if (!Number.isInteger(campYear) || campYear < 2000) {
  throw new Error('CAMP_YEAR debe ser un año válido (ej: 2027)');
}

const opensAt = new Date(process.env.REGISTRATION_OPENS_AT || '2026-11-27T00:00:00-03:00');
if (Number.isNaN(opensAt.getTime())) {
  throw new Error('REGISTRATION_OPENS_AT debe ser una fecha ISO válida (ej: 2026-11-27T00:00:00-03:00)');
}

const config = {
  port: process.env.PORT || 3000,
  isProd: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
  mongodbUri: process.env.MONGODB_URI,
  secret: process.env.SECRET,
  movalPass: process.env.MOVAL_PASS,
  // Edición del campamento a la que se asignan las nuevas inscripciones.
  campYear,
  // Las inscripciones abren solas en esta fecha (por defecto 27/11/2026 00:00 UTC-3).
  // REGISTRATION_OPEN=false las cierra manualmente aunque la fecha haya pasado.
  registrationOpensAt: opensAt,
  registrationForcedClosed: process.env.REGISTRATION_OPEN === 'false',
  // Orígenes del front que pueden enviar la ficha (separados por coma).
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'https://moval.uy,https://www.moval.uy')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  sessionHours: 3,
  // Fuera de producción (local) siempre está abierto, para poder desarrollar y probar.
  isRegistrationOpen: () =>
    !config.isProd ||
    (!config.registrationForcedClosed && Date.now() >= config.registrationOpensAt.getTime()),
};

export default config;
