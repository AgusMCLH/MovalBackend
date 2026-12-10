import { Camper } from '../models/camperModel.js';

class CampersDAO {
  constructor() {
    this.model = Camper;
  }
  getAllCampers(year) {
    return this.model.find({ year }).sort({ name: 1 }).lean();
  }
  getYears() {
    return this.model.distinct('year');
  }
  getCamperById(id) {
    return this.model.findById(id).lean();
  }
  createCamper(camperData) {
    return this.model.create(camperData);
  }
  updateCamper(id, camperData) {
    const update = { $set: camperData };
    // Al fijar monitors, el campo viejo `monitor` (un solo monitor) deja de valer.
    if (camperData.monitors !== undefined) update.$unset = { monitor: 1 };
    return this.model.findByIdAndUpdate(id, update, { new: true, runValidators: true }).lean();
  }
  deleteCamper(id) {
    return this.model.findByIdAndDelete(id).lean();
  }
}

export const campersDAO = new CampersDAO();
