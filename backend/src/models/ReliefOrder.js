import mongoose from 'mongoose';

const timelineEntrySchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now },
    event: { type: String, required: true },
    actor: { type: String, required: true },
  },
  { _id: false }
);

const reliefOrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    requestId: { type: String, required: true },
    disasterType: { type: String, default: 'Flood' },
    supplier: { type: String, required: true },
    supplierId: { type: String, required: true },
    vehicle: { type: String, required: true },
    destination: { type: String, required: true },
    destinationNodeId: { type: String, required: true },
    requiredSupply: { type: String, required: true },
    quantity: { type: Number, required: true },
    route: { type: [String], default: [] },
    estimatedTime: { type: Number, default: 30 },
    riskLevel: {
      type: String,
      enum: ['Low', 'Moderate', 'High', 'Critical'],
      default: 'Low',
    },
    safetyScore: { type: Number, min: 0, max: 100, default: 90 },
    status: {
      type: String,
      enum: [
        'Pending Approval',
        'Approved',
        'Dispatched',
        'In Transit',
        'Rerouted',
        'Delivered',
        'Rejected',
      ],
      default: 'Dispatched',
    },
    oversight: {
      decision: {
        type: String,
        enum: ['Approved', 'Flagged', 'Rejected'],
        default: 'Approved',
      },
      requiresHumanApproval: { type: Boolean, default: false },
      reasons: { type: [String], default: [] },
      safetyConstraintsChecked: { type: [String], default: [] },
      approvedBy: { type: String, default: null },
      reviewedAt: { type: Date, default: null },
      overrideNotes: { type: String, default: '' },
    },
    orchestrationRunId: { type: String, required: true },
    timeline: [timelineEntrySchema],
  },
  { timestamps: true }
);

export const ReliefOrder = mongoose.model('ReliefOrder', reliefOrderSchema);
