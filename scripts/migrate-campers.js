// Migración única para pasar a "una ficha por cédula y por edición".
//
//   node scripts/migrate-campers.js <año>           -> simulacro, no modifica nada
//   node scripts/migrate-campers.js <año> --apply   -> aplica los cambios
//
// <año> es la edición a la que pertenecen las fichas existentes sin `year`.
// Hace: 1) asigna `year` a las fichas que no lo tienen, 2) elimina el índice único
// viejo `dni_1` (si no, la misma cédula no podría inscribirse el año siguiente),
// 3) crea el índice único {dni, year}.
import mongoose from 'mongoose';
import config from '../src/utils/config.js';
import { Camper } from '../src/models/camperModel.js';

const year = Number(process.argv[2]);
const apply = process.argv.includes('--apply');

if (!Number.isInteger(year) || year < 2000) {
  console.error('Uso: node scripts/migrate-campers.js <año> [--apply]');
  process.exit(1);
}

await mongoose.connect(config.mongodbUri);
const collection = Camper.collection;

const withoutYear = await collection.countDocuments({ year: { $exists: false } });
const indexes = await collection.indexes().catch(() => []);
const legacyIndex = indexes.find((index) => index.name === 'dni_1');

console.log(`Fichas sin año: ${withoutYear} (se asignarían a ${year})`);
console.log(`Índice único viejo dni_1: ${legacyIndex ? 'presente (se elimina)' : 'no existe'}`);

if (!apply) {
  console.log('\nSimulacro: no se modificó nada. Repetí con --apply para ejecutar.');
} else {
  if (withoutYear) {
    const result = await collection.updateMany({ year: { $exists: false } }, { $set: { year } });
    console.log(`Fichas actualizadas: ${result.modifiedCount}`);
  }
  if (legacyIndex) await collection.dropIndex('dni_1');
  await Camper.createIndexes();
  console.log('Índices sincronizados. Migración completa.');
}

await mongoose.disconnect();
