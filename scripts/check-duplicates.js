// Diagnóstico de solo lectura: no modifica nada.
//
//   node scripts/check-duplicates.js
//
// Muestra los índices de `campers` (y de `campers2026` si existe) y las cédulas repetidas por
// edición. Imprime solo cédula, año, _id y fecha de creación (sin nombres ni datos de salud).
import mongoose from 'mongoose';
import config from '../src/utils/config.js';

await mongoose.connect(config.mongodbUri);
const db = mongoose.connection.db;
const names = (await db.listCollections().toArray()).map((c) => c.name);
console.log('Colecciones:', names.filter((n) => n.startsWith('camper')).join(', ') || '(ninguna)');

for (const name of ['campers', 'campers2026']) {
  if (!names.includes(name)) continue;
  const collection = db.collection(name);
  console.log(`\n== ${name}: ${await collection.countDocuments()} fichas ==`);
  const indexes = await collection.indexes();
  indexes.forEach((i) => console.log(`  índice ${i.name}${i.unique ? ' (único)' : ''}:`, JSON.stringify(i.key)));
  const hasUnique = indexes.some((i) => i.unique && i.key.dni === 1 && i.key.year === 1);
  console.log(`  ¿índice único {dni, year}? ${hasUnique ? 'SÍ' : 'NO'}`);

  // Misma cédula y misma edición.
  const exact = await collection
    .aggregate([
      { $group: { _id: { dni: '$dni', year: '$year' }, n: { $sum: 1 }, ids: { $push: '$_id' } } },
      { $match: { n: { $gt: 1 } } },
    ])
    .toArray();
  console.log(`  cédulas repetidas en la misma edición: ${exact.length}`);
  exact.forEach((g) => console.log(`    dni ${g._id.dni} año ${g._id.year}: ${g.n} fichas`, g.ids.map((id) => `${id} (${id.getTimestamp?.().toISOString()})`).join(' | ')));

  // Misma persona con y sin dígito verificador (1234567 y 12345678 empiezan igual).
  const all = await collection.find({}, { projection: { dni: 1, year: 1 } }).toArray();
  const byBase = new Map();
  for (const { _id, dni, year } of all) {
    const text = String(dni);
    for (const base of text.length === 8 ? [text.slice(0, 7)] : text.length === 7 ? [text] : []) {
      const key = `${base}|${year}`;
      byBase.set(key, [...(byBase.get(key) ?? []), { _id, dni }]);
    }
  }
  const near = [...byBase].filter(([, docs]) => new Set(docs.map((d) => d.dni)).size > 1);
  console.log(`  posibles repetidas con/sin dígito verificador: ${near.length}`);
  near.forEach(([key, docs]) => console.log(`    ${key}:`, docs.map((d) => `${d.dni} (${d._id})`).join(' | ')));
}

await mongoose.disconnect();
