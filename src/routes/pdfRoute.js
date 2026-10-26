import { generateCampersPDF } from '../utils/pdfCamperGenerator.js';
import CustomRouter from './customRouter.js';
import CampersController from '../controllers/campersController.js';
import MonitorsController from '../controllers/monitorsController.js';
import config from '../utils/config.js';
import { requireAuth } from '../middleware/requireAuth.js';

class PDFRoute extends CustomRouter {
  init() {
    this.get('/generate', requireAuth, async (req, res) => {
      const year = req.query.year === undefined ? config.campYear : Number(req.query.year);
      const campers = await CampersController.getAllCampers(year);
      const monitors = await MonitorsController.getAll(year);
      const pdfBuffer = generateCampersPDF(campers, year, monitors);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=campamentistas-${year}.pdf`);
      res.send(Buffer.from(pdfBuffer));
    });
  }
}

export default PDFRoute;
