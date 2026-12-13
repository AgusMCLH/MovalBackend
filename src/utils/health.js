import mongoose from 'mongoose';
import { connectDB } from './db.js';

// Por encima de este tiempo la base se considera caída, aunque termine respondiendo.
export const DB_LATENCY_LIMIT_MS = 10_000;

function timeout(ms) {
  let timer;
  const promise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Sin respuesta de MongoDB en ${ms} ms`)), ms);
  });
  return { promise, clear: () => clearTimeout(timer) };
}

// Mide cuánto tarda la base en responder un ping, incluida la conexión si todavía no estaba hecha.
// Nunca espera más que el límite: pasado ese tiempo ya se sabe que el resultado es "failed".
export async function checkDb() {
  const start = performance.now();
  const limit = timeout(DB_LATENCY_LIMIT_MS);
  try {
    await Promise.race([
      connectDB().then(() => mongoose.connection.db.admin().ping()),
      limit.promise,
    ]);
    const dbLatency = Math.round(performance.now() - start);
    const ok = dbLatency < DB_LATENCY_LIMIT_MS;
    if (!ok) console.error(`Health check: MongoDB tardó ${dbLatency} ms`);
    return { ok, dbLatency };
  } catch (error) {
    console.error('Health check: MongoDB no respondió:', error.message);
    return { ok: false, dbLatency: Math.round(performance.now() - start) };
  } finally {
    limit.clear();
  }
}

// Público y sin sesión: solo devuelve pass/failed, sin tiempos ni detalles del error
// (la latencia en ms queda en el log cuando falla).
export async function healthHandler(req, res) {
  const { ok } = await checkDb();
  const result = ok ? 'pass' : 'failed';
  res
    .status(ok ? 200 : 503)
    .set('Cache-Control', 'no-store')
    .json({ status: result, dbLatency: result });
}
