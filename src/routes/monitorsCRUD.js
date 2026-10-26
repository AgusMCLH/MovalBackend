import CustomRouter from './customRouter.js';
import MonitorsController from '../controllers/monitorsController.js';
import { requireAuth } from '../middleware/requireAuth.js';

export default class MonitorsCRUD extends CustomRouter {
  init() {
    this.get('/', requireAuth, async (req, res) => {
      res.json(await MonitorsController.getAll(req.query.year));
    });
    this.post('/', requireAuth, async (req, res) => {
      res.status(201).json(await MonitorsController.create(req.body));
    });
    this.put('/:id', requireAuth, async (req, res) => {
      res.json(await MonitorsController.update(req.params.id, req.body));
    });
    this.delete('/:id', requireAuth, async (req, res) => {
      await MonitorsController.delete(req.params.id);
      res.status(204).end();
    });
  }
}
