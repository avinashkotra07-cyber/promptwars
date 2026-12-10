import express from 'express';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { orchestrateEmergencyResponse } from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const requests = await ReliefRequest.find().sort({ priorityScore: -1, createdAt: -1 }).lean();
    return res.json({ requests });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const io = req.app.get('io');
    const emitEvent = io ? (evt, payload) => io.emit(evt, payload) : null;

    const {
      campName,
      destinationNodeId,
      affectedRegion = 'Region A',
      disasterType = 'Flood',
      affectedPopulation = 800,
      medicalUrgency = 'Urgent',
      requiredSupply = 'Drinking Water',
      requestedQuantity = 500,
      autoOrchestrate = true,
    } = req.body;

    const roadNetwork = await RoadNetwork.findOne({ networkId: 'primary-grid' }).lean();
    const targetId = destinationNodeId || campName || 'Relief Camp A';
    const node = roadNetwork?.nodes?.find((n) => n.nodeId === targetId);
    if (!node) {
      return res.status(400).json({ error: `Unknown destination node: ${targetId}` });
    }

    const requestId = `REQ-${Date.now().toString().slice(-5)}`;
    const reliefRequest = await ReliefRequest.create({
      requestId,
      campName: node.nodeId,
      destinationNodeId: node.nodeId,
      affectedRegion: affectedRegion || node.region,
      disasterType,
      affectedPopulation: Number(affectedPopulation),
      medicalUrgency,
      requiredSupply,
      requestedQuantity: Number(requestedQuantity),
      status: 'Pending',
      coordinates: { lat: node.lat, lng: node.lng },
    });

    let orchestration = null;
    if (autoOrchestrate) {
      orchestration = await orchestrateEmergencyResponse({
        requestId,
        emitEvent,
      });
    }

    io?.emit('request:created', { reliefRequest, orchestration });
    return res.status(201).json({ request: reliefRequest, orchestration });
  } catch (err) {
    return next(err);
  }
});

router.post('/:requestId/orchestrate', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const io = req.app.get('io');
    const emitEvent = io ? (evt, payload) => io.emit(evt, payload) : null;

    const result = await orchestrateEmergencyResponse({
      requestId: req.params.requestId,
      emitEvent,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
