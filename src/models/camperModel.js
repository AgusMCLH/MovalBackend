import mongoose from 'mongoose';

const medicationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    dosage: { type: String, default: '' },
  },
  { _id: false }
);

const camperSchema = new mongoose.Schema(
  {
    // Edición del campamento (ej: 2027). El DNI es único por edición, no global.
    year: { type: Number, required: true, index: true },
    name: { type: String, required: true },
    age: { type: Number, required: true },
    direction: { type: String, required: true },
    dni: { type: Number, required: true },
    telephone: { type: Number, required: false, default: 0 },
    parentsCellphone: { type: Number, required: true },
    hospital: { type: String, required: true },
    treatment: { type: String, required: false, default: 'Ninguno' },
    contraindications: { type: String, required: false, default: 'Ninguna' },
    medicalEmergency: { type: String, required: false, default: 'Ninguna' },
    illness: { type: String, required: false, default: 'Ninguna' },
    susceptibleIllness: { type: [String], default: [] },
    medications: { type: [medicationSchema], default: [] },
    // Monitores (referentes) asignados: puede tener más de uno, o ninguno.
    monitors: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Monitor' }], default: [] },
    // Formato anterior (un solo monitor). Solo se lee en fichas viejas; al guardar monitors se borra.
    monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor' },
    isPaid: { type: Boolean, required: false, default: false },
    // De dónde vino la ficha: formulario del sitio o carga manual desde el panel.
    source: { type: String, enum: ['web', 'manual'], default: 'web' },
    authorizedAt: { type: Date },
    // Momento en que aceptaron el aviso de privacidad sobre los datos de salud.
    privacyAcceptedAt: { type: Date },
  },
  { timestamps: true }
);

camperSchema.index({ dni: 1, year: 1 }, { unique: true });

export const Camper = mongoose.model('Camper', camperSchema);
