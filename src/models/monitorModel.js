import mongoose from 'mongoose';

// Monitor (referente) de una edición del campamento. Cada campamentista puede tener uno asignado.
const monitorSchema = new mongoose.Schema(
  {
    year: { type: Number, required: true, index: true },
    name: { type: String, required: true },
    telephone: { type: Number, required: false, default: 0 },
  },
  { timestamps: true }
);

export const Monitor = mongoose.model('Monitor', monitorSchema);
