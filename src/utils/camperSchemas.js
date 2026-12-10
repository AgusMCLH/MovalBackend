import { z } from 'zod';

// Mensajes de zod en español para lo que no tiene texto propio (cuerpo que no es un objeto, etc.).
z.config(z.locales.es());

// Acepta número o texto con separadores ("098 181 614", "1.234.567-8"): deja solo dígitos y saca
// ceros iniciales. Si el texto trae otra cosa (letras, "1.5", "1e1") devuelve NaN para que falle la
// validación, en vez de adivinar un número. `strict`: solo dígitos (para la edad).
const toNumber = (value, strict = false) => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!(strict ? /^\d+$/ : /^[\d\s.\-()]+$/).test(trimmed)) return trimmed === '' ? undefined : NaN;
  const digits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  return digits === '' ? undefined : Number(digits);
};

const number = (min, max, label, strict = false) =>
  z.preprocess(
    (value) => toNumber(value, strict),
    z
      .number({ error: `Dato inválido: ${label}` })
      .int(`Dato inválido: ${label}`)
      .min(min, `Dato inválido: ${label}`)
      .max(max, `Dato inválido: ${label}`)
  );

const text = (label, max = 100) =>
  z.string({ error: `${label} es obligatorio` }).trim().max(max, `${label} es demasiado largo`);
const requiredText = (label, max) => text(label, max).min(1, `${label} es obligatorio`);
// Texto opcional: vacío equivale a "no tiene".
const optionalText = (label, none) =>
  text(label)
    .transform((value) => value || none)
    .optional();

// Acepta array o texto separado por comas (formato anterior del formulario).
const toList = (value) =>
  typeof value === 'string'
    ? value.split(',').map((item) => item.trim()).filter(Boolean)
    : value;

const camperFields = {
  name: requiredText('El nombre'),
  age: number(1, 25, 'edad', true),
  dni: number(1_000_000, 99_999_999, 'cédula'),
  direction: requiredText('El domicilio'),
  telephone: z.preprocess(
    (value) => (value === '' || value === null ? undefined : toNumber(value)),
    z
      .number({ error: 'Dato inválido: teléfono' })
      .int('Dato inválido: teléfono')
      .min(10_000_000, 'Dato inválido: teléfono')
      .max(99_999_999, 'Dato inválido: teléfono')
      .optional()
  ).optional(),
  parentsCellphone: number(90_000_000, 99_999_999, 'celular de los padres'),
  hospital: requiredText('La sociedad médica'),
  medicalEmergency: requiredText('La emergencia médica'),
  illness: optionalText('La enfermedad', 'Ninguna'),
  treatment: optionalText('El tratamiento', 'Ninguno'),
  contraindications: optionalText('Las contraindicaciones', 'Ninguna'),
  susceptibleIllness: z.preprocess(
    (value) => (value === undefined ? [] : toList(value)),
    z.array(text('Propenso a sufrir', 40).min(1)).max(10)
  ),
  medications: z.preprocess(
    (value) => (value === undefined ? [] : value),
    z
      .array(z.object({ name: requiredText('El medicamento'), dosage: text('La dosis').default('') }))
      .max(10)
  ),
};

// Alta pública desde el formulario del sitio. Mismas reglas que la web (form.js): edad de 1 a 19 y
// teléfono particular obligatorio. La carga manual del panel es más flexible (hasta 25 años, teléfono opcional).
export const createCamperSchema = z.object({
  ...camperFields,
  age: number(1, 19, 'edad', true),
  telephone: number(10_000_000, 99_999_999, 'teléfono'),
  authorization: z.literal(true, { error: 'Debe autorizar la asistencia al campamento' }),
  privacyAccepted: z.literal(true, { error: 'Debe aceptar el aviso de privacidad' }),
  // Honeypot: un humano nunca completa este campo.
  secured: z.any().refine((value) => value === undefined || value === null || value === '', 'Solicitud inválida').optional(),
});

// Monitores asignados: lista de ids (vacía para quitarlos todos), sin repetidos.
const monitorRefs = z
  .array(z.string().regex(/^[a-f\d]{24}$/i, 'Monitor inválido'))
  .max(10, 'Demasiados monitores')
  .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))])
  .optional();

// Alta manual desde el dashboard (ficha en papel o recibida por otro medio):
// no pide los checks de la web (la autorización y el consentimiento van en papel).
export const manualCamperSchema = z.object({
  ...camperFields,
  year: z.preprocess((value) => toNumber(value), z.number({ error: 'Año inválido' }).int().min(2000).max(2100)).optional(),
  isPaid: z.boolean().optional(),
  monitors: monitorRefs,
});

// Edición desde el dashboard: parcial, y permite marcar el pago.
// Al editar, vaciar el teléfono particular lo borra (0 = sin teléfono) en vez de ignorarse.
const telephoneOnUpdate = z
  .preprocess(
    (value) => (value === '' || value === null ? 0 : toNumber(value)),
    z.union(
      [z.literal(0), z.number().int().min(10_000_000).max(99_999_999)],
      { error: 'Dato inválido: teléfono' }
    )
  )
  .optional();

export const updateCamperSchema = z
  .object({ ...camperFields, telephone: telephoneOnUpdate, isPaid: z.boolean({ error: 'isPaid debe ser booleano' }), monitors: monitorRefs })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'No hay campos para actualizar');

// Monitor (referente) del campamento.
const monitorFields = {
  name: requiredText('El nombre del monitor'),
  telephone: camperFields.telephone,
};
export const monitorSchema = z.object({
  ...monitorFields,
  year: z.preprocess((value) => toNumber(value), z.number({ error: 'Año inválido' }).int().min(2000).max(2100)).optional(),
});
export const updateMonitorSchema = z
  .object({ ...monitorFields, telephone: telephoneOnUpdate })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'No hay campos para actualizar');

export const formatZodError = (error) => error.issues.map((issue) => issue.message)[0];
