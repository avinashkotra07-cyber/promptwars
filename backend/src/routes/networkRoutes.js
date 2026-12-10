import express from 'express';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { handleDisruptionAndReroute } from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const roadNetwork = await RoadNetwork.findOne({ networkId: 'primary-grid' }).lean();
    return res.json({ roadNetwork });
  } catch (err) {
    return next(err);
  }
});

router.patch('/edges/:edgeId', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const { status, riskScore, hazardReason } = req.body;
    const network = await RoadNetwork.findOne({ networkId: 'primary-grid' });
    if (!network) return res.status(404).json({ error: 'Road network not found' });

    const edge = network.edges.find((e) => e.edgeId === req.params.edgeId);
    if (!edge) return res.status(404).json({ error: 'Road segment not found' });

    if (status) edge.status = status;
    if (riskScore !== undefined) edge.riskScore = Math.min(100, Math.max(0, Number(riskScore)));
    if (hazardReason !== undefined) edge.hazardReason = hazardReason;
    if (status === 'Clear' && riskScore === undefined) {
      edge.riskScore = 12;
      edge.hazardReason = '';
    }
    if (status === 'Blocked' && riskScore === undefined) {
      edge.riskScore = 95;
      edge.hazardReason = hazardReason || 'Roadway flooded / bridge compromised';
    }

    await network.save();

    const io = req.app.get('io');
    const emitEvent = io ? (evt, payload) => io.emit(evt, payload) : null;

    let rerouteResult = { affectedOrders: [] };
    if (edge.status === 'Blocked') {
      rerouteResult = await handleDisruptionAndReroute({
        edgeId: edge.edgeId,
        reason: edge.hazardReason || 'Road Blocked',
        emitEvent,
      });
    }

    io?.emit('network:updated', { edge, rerouteResult });
    return res.json({ edge, roadNetwork: network, rerouteResult });
  } catch (err) {
    return next(err);
  }
});

export default router;
