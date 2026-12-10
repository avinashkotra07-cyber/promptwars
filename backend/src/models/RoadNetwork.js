import mongoose from 'mongoose';

const nodeSchema = new mongoose.Schema(
  {
    nodeId: { type: String, required: true },
    name: { type: String, required: true },
    type: {
      type: String,
      enum: ['Warehouse', 'Checkpoint', 'Relief Camp', 'Medical Hub'],
      required: true,
    },
    region: { type: String, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

const edgeSchema = new mongoose.Schema(
  {
    edgeId: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    baseTimeMin: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Clear', 'Caution', 'Blocked'],
      default: 'Clear',
    },
    riskScore: { type: Number, min: 0, max: 100, default: 10 },
    hazardReason: { type: String, default: '' },
  },
  { _id: false }
);

const roadNetworkSchema = new mongoose.Schema(
  {
    networkId: { type: String, required: true, unique: true, default: 'primary-grid' },
    nodes: [nodeSchema],
    edges: [edgeSchema],
  },
  { timestamps: true }
);

export const RoadNetwork = mongoose.model('RoadNetwork', roadNetworkSchema);
