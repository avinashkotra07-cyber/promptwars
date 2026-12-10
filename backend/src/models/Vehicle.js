import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    vehicleId: { type: String, required: true, unique: true },
    callSign: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'Heavy Relief Truck',
        'All-Terrain 4x4',
        'Amphibious Carrier',
        'Medical Van',
        'Cargo Helicopter',
      ],
      default: 'Heavy Relief Truck',
    },
    capacity: { type: Number, required: true },
    fuelPercent: { type: Number, min: 0, max: 100, default: 95 },
    status: {
      type: String,
      enum: ['Available', 'Assigned', 'In Transit', 'Delayed', 'Maintenance'],
      default: 'Available',
    },
    currentNodeId: { type: String, required: true },
    position: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    destination: { type: String, default: null },
    assignedOrderId: { type: String, default: null },
    currentRoute: { type: [String], default: [] },
    routeProgress: { type: Number, min: 0, max: 100, default: 0 },
    speedKmh: { type: Number, default: 55 },
  },
  { timestamps: true }
);

export const Vehicle = mongoose.model('Vehicle', vehicleSchema);
