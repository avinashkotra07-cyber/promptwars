import express from 'express';
import { DisasterEvent } from '../models/DisasterEvent.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { runDisasterMonitoringAgent } from '../agents/disasterMonitoringAgent.js';
import { executeAgentStep } from '../agents/baseAgent.js';
import { orchestrateEmergencyResponse } from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const disasters = await DisasterEvent.find().sort({ createdAt: -1 }).lean();
    return res.json({ disasters });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const io = req.app.get('io');
    const emitEvent = io ? (evt, payload) => io.emit(evt, payload) : null;

    const {
      disasterType = 'Flood',
      affectedRegion = 'Region B',
      destinationNodeId,
      lat,
      lng,
      telemetry = {},
      autoCreateRequest = true,
      requiredSupply = 'Emergency Kits',
      requestedQuantity = 500,
      affectedPopulation = 1100,
      medicalUrgency = 'Urgent',
    } = req.body;

    const roadNetwork = await RoadNetwork.findOne({ networkId: 'primary-grid' }).lean();
    const campNodes = (roadNetwork?.nodes || []).filter(
      (n) => n.type === 'Relief Camp' || n.type === 'Medical Hub'
    );

    let targetNode =
      (destinationNodeId && roadNetwork?.nodes?.find((n) => n.nodeId === destinationNodeId)) || null;

    if (!targetNode && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && campNodes.length > 0) {
      targetNode = [...campNodes].sort((a, b) => {
        const da = (a.lat - Number(lat)) ** 2 + (a.lng - Number(lng)) ** 2;
        const db = (b.lat - Number(lat)) ** 2 + (b.lng - Number(lng)) ** 2;
        return da - db;
      })[0];
    }

    if (!targetNode) {
      targetNode = campNodes[0] || {
        nodeId: 'Relief Camp B',
        region: affectedRegion,
        lat: 13.142,
        lng: 80.296,
      };
    }

    const pinLat = Number.isFinite(Number(lat)) ? Number(lat) : targetNode.lat;
    const pinLng = Number.isFinite(Number(lng)) ? Number(lng) : targetNode.lng;
    const resolvedRegion = affectedRegion || targetNode.region || 'Sector Coastal';

    const runId = `MON-${Date.now().toString(36).toUpperCase()}`;
    const monitoringLog = await executeAgentStep({
      runId,
      agentName: 'Disaster Monitoring Agent',
      agentNumber: 1,
      stepOrder: 1,
      emitEvent,
      inputPayload: { disasterType, affectedRegion: resolvedRegion, telemetry, coordinates: { lat: pinLat, lng: pinLng } },
      handler: runDisasterMonitoringAgent,
    });

    const assessment = monitoringLog.outputPayload;
    const eventId = `EVT-${Date.now().toString().slice(-6)}`;
    const disaster = await DisasterEvent.create({
      eventId,
      disasterType: assessment.disasterType,
      affectedRegion: assessment.affectedRegion,
      severity: assessment.severity,
      riskScore: assessment.riskScore,
      alert: assessment.alert,
      status: 'Active',
      location: { lat: pinLat, lng: pinLng, radiusKm: 4.8 },
      telemetry: {
        rainfallMmHr: Number(telemetry.rainfallMmHr ?? 95),
        windSpeedKmh: Number(telemetry.windSpeedKmh ?? 85),
        floodWaterLevelM: Number(telemetry.floodWaterLevelM ?? 1.8),
        seismicMagnitude: Number(telemetry.seismicMagnitude ?? 0),
        visibilityKm: Number(telemetry.visibilityKm ?? 3.5),
        temperatureC: Number(telemetry.temperatureC ?? 27),
      },
    });

    let orchestration = null;
    if (autoCreateRequest) {
      const requestId = `REQ-${Date.now().toString().slice(-5)}`;
      await ReliefRequest.create({
        requestId,
        campName: targetNode.nodeId,
        destinationNodeId: targetNode.nodeId,
        affectedRegion: assessment.affectedRegion,
        disasterType: assessment.disasterType,
        disasterEventId: eventId,
        affectedPopulation: Number(affectedPopulation),
        medicalUrgency,
        requiredSupply,
        requestedQuantity: Number(requestedQuantity),
        priority: assessment.severity,
        priorityScore: assessment.riskScore,
        status: 'Pending',
        coordinates: { lat: targetNode.lat, lng: targetNode.lng },
      });

      orchestration = await orchestrateEmergencyResponse({
        requestId,
        telemetryOverride: disaster.telemetry,
        emitEvent,
      });
    }

    io?.emit('disaster:created', { disaster, orchestration });
    return res.status(201).json({ disaster, assessment, orchestration });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:eventId', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const disaster = await DisasterEvent.findOneAndUpdate(
      { eventId: req.params.eventId },
      { $set: req.body },
      { new: true }
    );
    if (!disaster) return res.status(404).json({ error: 'Disaster event not found' });
    req.app.get('io')?.emit('disaster:updated', disaster);
    return res.json({ disaster });
  } catch (err) {
    return next(err);
  }
});

export default router;
