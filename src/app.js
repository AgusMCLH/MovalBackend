import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import handlebars from 'express-handlebars';
import config from './utils/config.js';
import { ensureDb } from './utils/db.js';
import { healthHandler } from './utils/health.js';
import { requirePageAuth } from './middleware/requireAuth.js';
import CampersCRUD from './routes/campersCRUD.js';
import MonitorsCRUD from './routes/monitorsCRUD.js';
import LoginRoutes from './routes/login.js';
import PDFRoute from './routes/pdfRoute.js';

const app = express();

// Detrás del proxy de Vercel: necesario para que el rate limit vea la IP real.
app.set('trust proxy', 1);

// CSP desactivada: el dashboard usa Tailwind por CDN y scripts propios.
app.use(helmet({ contentSecurityPolicy: false }));
// En desarrollo se acepta el front servido desde localhost/127.0.0.1 en cualquier puerto.
const isLocalOrigin = (origin) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
app.use(
  cors({
    origin: (origin, callback) =>
      callback(null, !origin || config.allowedOrigins.includes(origin) || (!config.isProd && isLocalOrigin(origin))),
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  })
);
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());

// Datos personales y de salud: que ni el navegador ni un proxy los guarden en caché.
app.use(['/api', '/dashboard'], (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(express.static(path.join(process.cwd(), 'public')));
app.engine('handlebars', handlebars.engine());
app.set('views', path.join(process.cwd(), 'src', 'views'));
app.set('view engine', 'handlebars');

app.use('/login', new LoginRoutes().getRouter());
app.get('/dashboard', requirePageAuth, (req, res) => {
  res.render('campers', { campYear: config.campYear });
});
// Estado público de las inscripciones (no usa la base): la web lo consulta al abrir el formulario
// para avisar antes de que la familia llene la ficha, sobre todo si se cerraron a mano.
app.get('/api/registration', (req, res) => {
  const status = config.registrationStatus();
  res.json({ open: status === 'open', reason: status, opensAt: config.registrationOpensAt.toISOString() });
});
// Health check: va antes de ensureDb para poder informar "failed" en vez de cortar con 503 genérico.
app.get('/api/health', healthHandler);
app.use('/api', ensureDb);
app.use('/api/campers', new CampersCRUD().getRouter());
app.use('/api/monitors', new MonitorsCRUD().getRouter());
app.use('/api/pdf', new PDFRoute().getRouter());
app.get('/', (req, res) => res.redirect('/login'));

app.use((req, res) => res.status(404).json({ error: 'No encontrado' }));
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Solicitud demasiado grande' });
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// En Vercel la app se exporta; en local se levanta el servidor.
if (!process.env.VERCEL) {
  app.listen(config.port, () => console.log(`Server is running on port ${config.port}`));
}

export default app;
