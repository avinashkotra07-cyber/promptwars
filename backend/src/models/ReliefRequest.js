import mongoose from 'mongoose';

const reliefRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true },
    campName: { type: String, required: true },
    destinationNodeId: { type: String, required: true },
    affectedRegion: { type: String, required: true },
    disasterType: { type: String, default: 'Flood' },
    disasterEventId: { type: String, default: null },
    affectedPopulation: { type: Number, required: true, min: 1 },
    medicalUrgency: {
      type: String,
      enum: ['Immediate', 'Urgent', 'Moderate', 'Standard'],
      default: 'Urgent',
    },
    requiredSupply: {
      type: String,
      enum: ['Drinking Water', 'Food Rations', 'Medicines', 'Blankets', 'Emergency Kits'],
      required: true,
    },
    requestedQuantity: { type: Number, required: true, min: 1 },
    priority: {
      type: String,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      default: 'High',
    },
    priorityScore: { type: Number, min: 0, max: 100, default: 75 },
    priorityReason: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Prioritized', 'Awaiting Approval', 'Dispatched', 'Delivered', 'Rejected'],
      default: 'Pending',
    },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

export const ReliefRequest = mongoose.model('ReliefRequest', reliefRequestSchema);
