import mongoose from 'mongoose';
import config from './config.js';
import { Camper } from '../models/camperModel.js';

// En serverless cada invocación puede reutilizar el proceso: se cachea la conexión.
let connecting = null;

export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = mongoose
      .connect(config.mongodbUri, { serverSelectionTimeoutMS: 8000 })
      // Espera a que existan los índices (el único {dni, year}) antes de aceptar escrituras.
      .then(() => Camper.init())
      .catch((error) => {
        connecting = null;
        throw error;
      });
  }
  return connecting;
}

export async function ensureDb(req, res, next) {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('MongoDB no disponible:', error.message);
    res.status(503).json({ error: 'Servicio no disponible, intentá de nuevo en unos minutos' });
  }
}
