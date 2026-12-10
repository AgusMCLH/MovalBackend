import { HttpError } from './httpError.js';

// Año de la edición pedido por query o parámetro: solo 4 dígitos ("2027"). Sin valor usa `fallback`.
// Antes "?year=" se tomaba como 0 y "year[]=1" como 1 en vez de dar error.
export function parseYearParam(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) throw new HttpError(400, 'Año inválido');
  return Number(value);
}
