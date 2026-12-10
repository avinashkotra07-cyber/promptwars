import mongoose from 'mongoose';

const disasterEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    disasterType: {
      type: String,
      enum: [
        'Flood',
        'Earthquake',
        'Cyclone',
        'Wildfire',
        'Transport Disruption',
        'Humanitarian Emergency',
      ],
      required: true,
    },
    affectedRegion: { type: String, required: true },
    severity: {
      type: String,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      required: true,
    },
    riskScore: { type: Number, min: 0, max: 100, required: true },
    alert: { type: String, required: true },
    status: {
      type: String,
      enum: ['Active', 'Contained', 'Resolved'],
      default: 'Active',
    },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      radiusKm: { type: Number, default: 8 },
    },
    telemetry: {
      rainfallMmHr: { type: Number, default: 0 },
      windSpeedKmh: { type: Number, default: 0 },
      floodWaterLevelM: { type: Number, default: 0 },
      seismicMagnitude: { type: Number, default: 0 },
      visibilityKm: { type: Number, default: 10 },
      temperatureC: { type: Number, default: 28 },
    },
    detectedByAgent: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const DisasterEvent = mongoose.model('DisasterEvent', disasterEventSchema);
