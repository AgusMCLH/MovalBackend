import mongoose from 'mongoose';
import { monitorsDAO } from '../DAO/monitorsDAO.js';
import config from '../utils/config.js';
import { HttpError } from '../utils/httpError.js';
import { monitorSchema, updateMonitorSchema, formatZodError } from '../utils/camperSchemas.js';

const toView = (monitor) => ({
  id: String(monitor._id),
  year: monitor.year,
  name: monitor.name,
  telephone: monitor.telephone ? String(monitor.telephone) : '',
});

function parseId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'ID inválido');
  return id;
}

function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, formatZodError(result.error));
  return result.data;
}

class MonitorsController {
  async getAll(year) {
    const parsed = year === undefined ? config.campYear : Number(year);
    if (!Number.isInteger(parsed)) throw new HttpError(400, 'Año inválido');
    return (await monitorsDAO.getAll(parsed)).map(toView);
  }

  async create(body) {
    const data = parseBody(monitorSchema, body);
    const monitor = await monitorsDAO.create({ ...data, year: data.year ?? config.campYear });
    return toView(monitor.toObject());
  }

  async update(id, body) {
    const data = parseBody(updateMonitorSchema, body);
    const monitor = await monitorsDAO.update(parseId(id), data);
    if (!monitor) throw new HttpError(404, 'Monitor no encontrado');
    return toView(monitor);
  }

  async delete(id) {
    const monitor = await monitorsDAO.delete(parseId(id));
    if (!monitor) throw new HttpError(404, 'Monitor no encontrado');
  }
}

export default new MonitorsController();
