import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { DisasterEvent } from '../models/DisasterEvent.js';
import { Supplier } from '../models/Supplier.js';
import { Vehicle } from '../models/Vehicle.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { AgentExecutionLog } from '../models/AgentExecutionLog.js';

export const INITIAL_NODES = [
  { nodeId: 'Warehouse A', name: 'AquaPure Logistics Hub (Warehouse A)', type: 'Warehouse', region: 'Sector West', lat: 13.115, lng: 80.195 },
  { nodeId: 'Warehouse B', name: 'MedCore Depot (Warehouse B)', type: 'Warehouse', region: 'Sector Metro', lat: 13.055, lng: 80.200 },
  { nodeId: 'Warehouse C', name: 'Southern Relief Hub (Warehouse C)', type: 'Warehouse', region: 'Sector South', lat: 12.975, lng: 80.210 },
  { nodeId: 'Checkpoint B', name: 'Central Overpass Hub (Checkpoint B)', type: 'Checkpoint', region: 'Central Corridor', lat: 13.085, lng: 80.242 },
  { nodeId: 'Checkpoint C', name: 'North Ridge Junction (Checkpoint C)', type: 'Checkpoint', region: 'North Ridge', lat: 13.132, lng: 80.258 },
  { nodeId: 'Checkpoint D', name: 'South Causeway Gate (Checkpoint D)', type: 'Checkpoint', region: 'South Basin', lat: 13.015, lng: 80.248 },
  { nodeId: 'Relief Camp A', name: 'Relief Camp A (Coastal Shelter)', type: 'Relief Camp', region: 'Region A', lat: 13.095, lng: 80.290 },
  { nodeId: 'Relief Camp B', name: 'Relief Camp B (Harbor High Ground)', type: 'Relief Camp', region: 'Region B', lat: 13.142, lng: 80.296 },
  { nodeId: 'Relief Camp C', name: 'Relief Camp C (Delta Medical Triage)', type: 'Medical Hub', region: 'Region C', lat: 13.035, lng: 80.285 },
  { nodeId: 'Relief Camp D', name: 'Relief Camp D (Estuary Evacuation)', type: 'Relief Camp', region: 'Region D', lat: 12.978, lng: 80.272 },
];

export const INITIAL_EDGES = [
  { edgeId: 'E-WA-CB', from: 'Warehouse A', to: 'Checkpoint B', distanceKm: 6.2, baseTimeMin: 12, status: 'Clear', riskScore: 10, hazardReason: '' },
  { edgeId: 'E-WA-CC', from: 'Warehouse A', to: 'Checkpoint C', distanceKm: 7.4, baseTimeMin: 14, status: 'Clear', riskScore: 8, hazardReason: '' },
  { edgeId: 'E-WA-WB', from: 'Warehouse A', to: 'Warehouse B', distanceKm: 6.8, baseTimeMin: 13, status: 'Clear', riskScore: 12, hazardReason: '' },
  { edgeId: 'E-WB-CB', from: 'Warehouse B', to: 'Checkpoint B', distanceKm: 5.5, baseTimeMin: 11, status: 'Clear', riskScore: 14, hazardReason: '' },
  { edgeId: 'E-WB-CD', from: 'Warehouse B', to: 'Checkpoint D', distanceKm: 6.9, baseTimeMin: 14, status: 'Clear', riskScore: 15, hazardReason: '' },
  { edgeId: 'E-WB-WC', from: 'Warehouse B', to: 'Warehouse C', distanceKm: 9.1, baseTimeMin: 18, status: 'Clear', riskScore: 10, hazardReason: '' },
  { edgeId: 'E-WC-CD', from: 'Warehouse C', to: 'Checkpoint D', distanceKm: 6.1, baseTimeMin: 12, status: 'Clear', riskScore: 12, hazardReason: '' },
  { edgeId: 'E-WC-RD', from: 'Warehouse C', to: 'Relief Camp D', distanceKm: 6.8, baseTimeMin: 15, status: 'Clear', riskScore: 18, hazardReason: '' },
  { edgeId: 'E-CB-CC', from: 'Checkpoint B', to: 'Checkpoint C', distanceKm: 5.8, baseTimeMin: 11, status: 'Clear', riskScore: 12, hazardReason: '' },
  { edgeId: 'E-CB-CD', from: 'Checkpoint B', to: 'Checkpoint D', distanceKm: 7.8, baseTimeMin: 15, status: 'Clear', riskScore: 16, hazardReason: '' },
  { edgeId: 'E-CB-RA', from: 'Checkpoint B', to: 'Relief Camp A', distanceKm: 5.4, baseTimeMin: 12, status: 'Caution', riskScore: 38, hazardReason: 'Moderate surface water pooling' },
  { edgeId: 'E-CB-RC', from: 'Checkpoint B', to: 'Relief Camp C', distanceKm: 7.2, baseTimeMin: 15, status: 'Clear', riskScore: 20, hazardReason: '' },
  { edgeId: 'E-CC-RB', from: 'Checkpoint C', to: 'Relief Camp B', distanceKm: 4.5, baseTimeMin: 10, status: 'Clear', riskScore: 15, hazardReason: '' },
  { edgeId: 'E-CC-RA', from: 'Checkpoint C', to: 'Relief Camp A', distanceKm: 5.6, baseTimeMin: 12, status: 'Clear', riskScore: 18, hazardReason: '' },
  { edgeId: 'E-RB-RA', from: 'Relief Camp B', to: 'Relief Camp A', distanceKm: 5.2, baseTimeMin: 11, status: 'Clear', riskScore: 22, hazardReason: '' },
  { edgeId: 'E-CD-RC', from: 'Checkpoint D', to: 'Relief Camp C', distanceKm: 4.7, baseTimeMin: 10, status: 'Clear', riskScore: 22, hazardReason: '' },
  { edgeId: 'E-CD-RD', from: 'Checkpoint D', to: 'Relief Camp D', distanceKm: 4.9, baseTimeMin: 11, status: 'Caution', riskScore: 42, hazardReason: 'High coastal gust advisory' },
  { edgeId: 'E-RC-RA', from: 'Relief Camp C', to: 'Relief Camp A', distanceKm: 6.7, baseTimeMin: 14, status: 'Clear', riskScore: 25, hazardReason: '' },
  { edgeId: 'E-RC-RD', from: 'Relief Camp C', to: 'Relief Camp D', distanceKm: 6.5, baseTimeMin: 14, status: 'Clear', riskScore: 24, hazardReason: '' },
];

export async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { seeded: false, message: 'Database already initialized' };
  }

  if (force) {
    await Promise.all([
      DisasterEvent.deleteMany({}),
      Supplier.deleteMany({}),
      Vehicle.deleteMany({}),
      RoadNetwork.deleteMany({}),
      ReliefRequest.deleteMany({}),
      ReliefOrder.deleteMany({}),
      AgentExecutionLog.deleteMany({}),
    ]);
  }

  if (existingUsers === 0) {
    const commanderHash = await bcrypt.hash('resqflow123', 10);
    const operatorHash = await bcrypt.hash('operator123', 10);
    await User.insertMany([
      {
        name: 'Commander Elena Vance',
        email: 'commander@resqflow.ai',
        passwordHash: commanderHash,
        role: 'commander',
        badgeId: 'CMD-01',
      },
      {
        name: 'Marcus Chen',
        email: 'operator@resqflow.ai',
        passwordHash: operatorHash,
        role: 'operator',
        badgeId: 'OP-104',
      },
    ]);
  }

  await RoadNetwork.create({
    networkId: 'primary-grid',
    nodes: INITIAL_NODES,
    edges: INITIAL_EDGES,
  });

  await DisasterEvent.insertMany([
    {
      eventId: 'EVT-2026-01',
      disasterType: 'Flood',
      affectedRegion: 'Region A',
      severity: 'Critical',
      riskScore: 92,
      alert: 'Immediate relief required: Coastal flash flooding exceeding 2.4m surge.',
      status: 'Active',
      location: { lat: 13.095, lng: 80.285, radiusKm: 4.5 },
      telemetry: {
        rainfallMmHr: 118,
        windSpeedKmh: 74,
        floodWaterLevelM: 2.4,
        seismicMagnitude: 0,
        visibilityKm: 2.1,
        temperatureC: 25,
      },
    },
    {
      eventId: 'EVT-2026-02',
      disasterType: 'Cyclone',
      affectedRegion: 'Region D',
      severity: 'High',
      riskScore: 79,
      alert: 'Cyclone landfall corridor: Gale force winds affecting Estuary Evacuation Zone.',
      status: 'Active',
      location: { lat: 12.980, lng: 80.268, radiusKm: 5.2 },
      telemetry: {
        rainfallMmHr: 68,
        windSpeedKmh: 112,
        floodWaterLevelM: 1.3,
        seismicMagnitude: 0,
        visibilityKm: 3.4,
        temperatureC: 24,
      },
    },
  ]);

  await Supplier.insertMany([
    {
      supplierId: 'SUP-A',
      name: 'Supplier A',
      region: 'Sector West',
      nodeId: 'Warehouse A',
      location: { lat: 13.115, lng: 80.195 },
      status: 'Operational',
      reliabilityScore: 98,
      inventory: [
        { supplyType: 'Drinking Water', quantity: 5000, unit: 'liters', minThreshold: 500 },
        { supplyType: 'Food Rations', quantity: 3200, unit: 'packs', minThreshold: 400 },
        { supplyType: 'Emergency Kits', quantity: 1400, unit: 'kits', minThreshold: 150 },
        { supplyType: 'Blankets', quantity: 1100, unit: 'units', minThreshold: 200 },
        { supplyType: 'Medicines', quantity: 450, unit: 'boxes', minThreshold: 100 },
      ],
    },
    {
      supplierId: 'SUP-B',
      name: 'Supplier B',
      region: 'Sector Metro',
      nodeId: 'Warehouse B',
      location: { lat: 13.055, lng: 80.200 },
      status: 'Operational',
      reliabilityScore: 95,
      inventory: [
        { supplyType: 'Medicines', quantity: 2600, unit: 'boxes', minThreshold: 250 },
        { supplyType: 'Emergency Kits', quantity: 1850, unit: 'kits', minThreshold: 200 },
        { supplyType: 'Drinking Water', quantity: 2400, unit: 'liters', minThreshold: 400 },
        { supplyType: 'Food Rations', quantity: 1600, unit: 'packs', minThreshold: 300 },
        { supplyType: 'Blankets', quantity: 900, unit: 'units', minThreshold: 150 },
      ],
    },
    {
      supplierId: 'SUP-C',
      name: 'Supplier C',
      region: 'Sector South',
      nodeId: 'Warehouse C',
      location: { lat: 12.975, lng: 80.210 },
      status: 'Operational',
      reliabilityScore: 92,
      inventory: [
        { supplyType: 'Blankets', quantity: 3500, unit: 'units', minThreshold: 300 },
        { supplyType: 'Food Rations', quantity: 2800, unit: 'packs', minThreshold: 350 },
        { supplyType: 'Drinking Water', quantity: 3100, unit: 'liters', minThreshold: 500 },
        { supplyType: 'Emergency Kits', quantity: 950, unit: 'kits', minThreshold: 120 },
        { supplyType: 'Medicines', quantity: 700, unit: 'boxes', minThreshold: 100 },
      ],
    },
  ]);

  await Vehicle.insertMany([
    {
      vehicleId: 'VEH001',
      callSign: 'TITAN-01',
      type: 'Heavy Relief Truck',
      capacity: 1500,
      fuelPercent: 94,
      status: 'Available',
      currentNodeId: 'Warehouse A',
      position: { lat: 13.115, lng: 80.195 },
      speedKmh: 58,
    },
    {
      vehicleId: 'VEH002',
      callSign: 'AMPHIB-02',
      type: 'Amphibious Carrier',
      capacity: 1200,
      fuelPercent: 89,
      status: 'Available',
      currentNodeId: 'Warehouse B',
      position: { lat: 13.055, lng: 80.200 },
      speedKmh: 50,
    },
    {
      vehicleId: 'VEH003',
      callSign: 'MEDEVAC-03',
      type: 'Medical Van',
      capacity: 800,
      fuelPercent: 91,
      status: 'Available',
      currentNodeId: 'Warehouse B',
      position: { lat: 13.058, lng: 80.203 },
      speedKmh: 68,
    },
    {
      vehicleId: 'VEH004',
      callSign: 'RANGER-04',
      type: 'All-Terrain 4x4',
      capacity: 950,
      fuelPercent: 84,
      status: 'Available',
      currentNodeId: 'Warehouse C',
      position: { lat: 12.975, lng: 80.210 },
      speedKmh: 62,
    },
    {
      vehicleId: 'VEH005',
      callSign: 'SKYHAWK-05',
      type: 'Cargo Helicopter',
      capacity: 700,
      fuelPercent: 78,
      status: 'Available',
      currentNodeId: 'Checkpoint C',
      position: { lat: 13.132, lng: 80.258 },
      speedKmh: 120,
    },
    {
      vehicleId: 'VEH006',
      callSign: 'ATLAS-06',
      type: 'Heavy Relief Truck',
      capacity: 1800,
      fuelPercent: 28,
      status: 'Maintenance',
      currentNodeId: 'Warehouse A',
      position: { lat: 13.118, lng: 80.192 },
      speedKmh: 45,
    },
  ]);

  await ReliefRequest.insertMany([
    {
      requestId: 'REQ001',
      campName: 'Relief Camp A',
      destinationNodeId: 'Relief Camp A',
      affectedRegion: 'Region A',
      disasterType: 'Flood',
      disasterEventId: 'EVT-2026-01',
      affectedPopulation: 1850,
      medicalUrgency: 'Immediate',
      requiredSupply: 'Drinking Water',
      requestedQuantity: 900,
      priority: 'Critical',
      priorityScore: 96,
      priorityReason: 'High population affected (1,850) and immediate water & medical survival needs in Flood Zone A.',
      status: 'Pending',
      coordinates: { lat: 13.095, lng: 80.290 },
    },
    {
      requestId: 'REQ002',
      campName: 'Relief Camp C',
      destinationNodeId: 'Relief Camp C',
      affectedRegion: 'Region C',
      disasterType: 'Flood',
      disasterEventId: 'EVT-2026-01',
      affectedPopulation: 720,
      medicalUrgency: 'Immediate',
      requiredSupply: 'Medicines',
      requestedQuantity: 400,
      priority: 'Critical',
      priorityScore: 91,
      priorityReason: 'Triage hub running low on trauma and waterborne disease medication.',
      status: 'Pending',
      coordinates: { lat: 13.035, lng: 80.285 },
    },
    {
      requestId: 'REQ003',
      campName: 'Relief Camp D',
      destinationNodeId: 'Relief Camp D',
      affectedRegion: 'Region D',
      disasterType: 'Cyclone',
      disasterEventId: 'EVT-2026-02',
      affectedPopulation: 940,
      medicalUrgency: 'Urgent',
      requiredSupply: 'Blankets',
      requestedQuantity: 650,
      priority: 'High',
      priorityScore: 82,
      priorityReason: 'Evacuation shelter experiencing high winds and overnight hypothermia risk.',
      status: 'Pending',
      coordinates: { lat: 12.978, lng: 80.272 },
    },
  ]);

  return { seeded: true, message: 'RESQFLOW tactical dataset initialized' };
}
