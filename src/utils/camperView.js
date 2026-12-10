// Normaliza un camper para mostrarlo (dashboard, PDF). Tolera documentos incompletos o del
// formato anterior (susceptibleIllness como texto, campos ausentes).
const NONE = new Set(['ninguna', 'ninguno']);

const list = (value) =>
  [value]
    .flat()
    .flatMap((item) => String(item ?? '').split(','))
    .map((item) => item.trim())
    .filter((item) => item && !NONE.has(item.toLowerCase()));

const orNone = (value, none) => (String(value ?? '').trim() ? String(value).trim() : none);

export function toCamperView(camper) {
  return {
    id: String(camper._id),
    year: camper.year ?? null,
    name: camper.name ?? '',
    age: camper.age ?? '',
    dni: camper.dni ?? '',
    direction: camper.direction ?? '',
    telephone: camper.telephone ? String(camper.telephone) : '',
    parentsCellphone: camper.parentsCellphone ?? '',
    hospital: camper.hospital ?? '',
    medicalEmergency: orNone(camper.medicalEmergency, 'Ninguna'),
    illness: orNone(camper.illness, 'Ninguna'),
    treatment: orNone(camper.treatment, 'Ninguno'),
    contraindications: orNone(camper.contraindications, 'Ninguna'),
    susceptibleIllness: list(camper.susceptibleIllness),
    medications: (camper.medications ?? [])
      .map((med) =>
        typeof med === 'string'
          ? { name: med, dosage: '' }
          : { name: med?.name ?? '', dosage: med?.dosage ?? '' }
      )
      .filter((med) => med.name),
    isPaid: camper.isPaid === true,
    // Fichas viejas tienen un solo `monitor`; las nuevas, la lista `monitors`.
    monitorIds: [...new Set([...(camper.monitors ?? []), ...(camper.monitor ? [camper.monitor] : [])].map(String))],
    source: camper.source ?? 'web',
    createdAt: camper.createdAt ?? null,
  };
}
