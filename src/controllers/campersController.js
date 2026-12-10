import mongoose from 'mongoose';
import { monitorsDAO } from '../DAO/monitorsDAO.js';
import { campersDAO } from '../DAO/campersDAO.js';
import config from '../utils/config.js';
import { HttpError } from '../utils/httpError.js';
import { parseYearParam } from '../utils/parseYear.js';
import { toCamperView } from '../utils/camperView.js';
import {
  createCamperSchema,
  manualCamperSchema,
  updateCamperSchema,
  formatZodError,
} from '../utils/camperSchemas.js';

const DUPLICATE_KEY = 11000;

function parseId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'ID inválido');
  return id;
}

const parseYear = (year) => parseYearParam(year, config.campYear);

function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, formatZodError(result.error));
  return result.data;
}

// Los monitores tienen que existir y ser de la misma edición que el campamentista.
async function checkMonitors(monitorIds, year) {
  if (!monitorIds?.length) return;
  const found = await monitorsDAO.getByIds(monitorIds);
  if (found.length !== monitorIds.length) throw new HttpError(400, 'El monitor no existe');
  if (year !== undefined && found.some((monitor) => monitor.year !== year)) {
    throw new HttpError(400, 'El monitor es de otro campamento');
  }
}

class CampersController {
  async getAllCampers(year) {
    const campers = await campersDAO.getAllCampers(parseYear(year));
    return campers.map(toCamperView);
  }

  async getYears() {
    const years = (await campersDAO.getYears()).filter(Number.isInteger);
    if (!years.includes(config.campYear)) years.push(config.campYear);
    return years.sort((a, b) => b - a);
  }

  async getCamperById(id) {
    const camper = await campersDAO.getCamperById(parseId(id));
    if (!camper) throw new HttpError(404, 'Campamentista no encontrado');
    return toCamperView(camper);
  }

  async createCamper(body) {
    const status = config.registrationStatus();
    if (status !== 'open') {
      throw new HttpError(
        403,
        status === 'closed'
          ? 'Las inscripciones están cerradas.'
          : 'Todavía no abrimos inscripciones. Volvé a intentar más adelante.'
      );
    }
    const { authorization, privacyAccepted, secured, ...data } = parseBody(createCamperSchema, body);

    try {
      const camper = await campersDAO.createCamper({
        ...data,
        year: config.campYear,
        authorizedAt: new Date(),
        privacyAcceptedAt: new Date(),
      });
      return toCamperView(camper.toObject());
    } catch (error) {
      if (error.code === DUPLICATE_KEY) {
        throw new HttpError(409, 'Ya existe una ficha para esa cédula en este campamento');
      }
      throw error;
    }
  }

  // Carga manual desde el panel: no depende de la fecha de apertura ni de los checks de la web.
  async createManualCamper(body) {
    const data = parseBody(manualCamperSchema, body);
    await checkMonitors(data.monitors, data.year ?? config.campYear);
    try {
      const camper = await campersDAO.createCamper({
        ...data,
        year: data.year ?? config.campYear,
        source: 'manual',
      });
      return toCamperView(camper.toObject());
    } catch (error) {
      if (error.code === DUPLICATE_KEY) {
        throw new HttpError(409, 'Ya existe una ficha para esa cédula en este campamento');
      }
      throw error;
    }
  }

  async updateCamper(id, body) {
    const data = parseBody(updateCamperSchema, body);
    if (data.monitors?.length) {
      const current = await campersDAO.getCamperById(parseId(id));
      if (!current) throw new HttpError(404, 'Campamentista no encontrado');
      await checkMonitors(data.monitors, current.year);
    }
    try {
      const camper = await campersDAO.updateCamper(parseId(id), data);
      if (!camper) throw new HttpError(404, 'Campamentista no encontrado');
      return toCamperView(camper);
    } catch (error) {
      if (error.code === DUPLICATE_KEY) {
        throw new HttpError(409, 'Ya existe otra ficha con esa cédula en este campamento');
      }
      throw error;
    }
  }

  async deleteCamper(id) {
    const camper = await campersDAO.deleteCamper(parseId(id));
    if (!camper) throw new HttpError(404, 'Campamentista no encontrado');
  }
}

export default new CampersController();
