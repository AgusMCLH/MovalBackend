import { Monitor } from '../models/monitorModel.js';
import { Camper } from '../models/camperModel.js';

class MonitorsDAO {
  getAll(year) {
    return Monitor.find({ year }).sort({ name: 1 }).lean();
  }
  getById(id) {
    return Monitor.findById(id).lean();
  }
  getByIds(ids) {
    return Monitor.find({ _id: { $in: ids } }).lean();
  }
  create(data) {
    return Monitor.create(data);
  }
  update(id, data) {
    return Monitor.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
  }
  async delete(id) {
    const monitor = await Monitor.findByIdAndDelete(id).lean();
    // Los chicos que lo tenían asignado siguen con sus otros monitores (si tienen).
    if (monitor) {
      await Camper.updateMany({ monitors: id }, { $pull: { monitors: id } });
      await Camper.updateMany({ monitor: id }, { $unset: { monitor: 1 } });
    }
    return monitor;
  }
}

export const monitorsDAO = new MonitorsDAO();
