import rateLimit from 'express-rate-limit';
import CustomRouter from './customRouter.js';
import CampersController from '../controllers/campersController.js';
import { requireAuth } from '../middleware/requireAuth.js';

// Límite por IP para el alta pública (en serverless es por instancia: freno básico anti-spam).
// Solo cuentan las altas exitosas: un error de tipeo (400/409/403) no gasta cupo, y muchas familias
// comparten IP (wifi de un colegio, datos móviles), así que el tope es holgado.
const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  skipFailedRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados envíos, intentá más tarde' },
});

export default class CampersCRUD extends CustomRouter {
  init() {
    // Alta pública: la usa el formulario de moval.uy.
    this.post('/', createLimiter, async (req, res) => {
      await CampersController.createCamper(req.body);
      res.status(201).json({ message: 'Campamentista creado con éxito' });
    });

    // Todo lo demás es del dashboard y exige sesión.
    this.post('/manual', requireAuth, async (req, res) => {
      res.status(201).json(await CampersController.createManualCamper(req.body));
    });
    this.get('/years', requireAuth, async (req, res) => {
      res.json(await CampersController.getYears());
    });
    this.get('/', requireAuth, async (req, res) => {
      res.json(await CampersController.getAllCampers(req.query.year));
    });
    this.get('/:id', requireAuth, async (req, res) => {
      res.json(await CampersController.getCamperById(req.params.id));
    });
    this.put('/:id', requireAuth, async (req, res) => {
      res.json(await CampersController.updateCamper(req.params.id, req.body));
    });
    this.delete('/:id', requireAuth, async (req, res) => {
      await CampersController.deleteCamper(req.params.id);
      res.status(204).end();
    });
  }
}
