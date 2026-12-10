import mongoose from 'mongoose';

const inventoryItemSchema = new mongoose.Schema(
  {
    supplyType: {
      type: String,
      enum: ['Drinking Water', 'Food Rations', 'Medicines', 'Blankets', 'Emergency Kits'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'units' },
    minThreshold: { type: Number, default: 200 },
  },
  { _id: false }
);

const supplierSchema = new mongoose.Schema(
  {
    supplierId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    region: { type: String, required: true },
    nodeId: { type: String, required: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    status: {
      type: String,
      enum: ['Operational', 'Limited', 'Offline'],
      default: 'Operational',
    },
    reliabilityScore: { type: Number, min: 0, max: 100, default: 96 },
    inventory: [inventoryItemSchema],
  },
  { timestamps: true }
);

export const Supplier = mongoose.model('Supplier', supplierSchema);
