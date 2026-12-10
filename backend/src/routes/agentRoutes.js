import express from 'express';
import { AgentExecutionLog } from '../models/AgentExecutionLog.js';
import { DisasterEvent } from '../models/DisasterEvent.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { Vehicle } from '../models/Vehicle.js';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { getActiveAIProvider, runStructuredAgentLLM } from '../agents/aiProvider.js';
import { setSimulationEnabled, isSimulationEnabled } from '../services/simulationService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

const AGENT_DEFINITIONS = [
  { agentNumber: 1, name: 'Disaster Monitoring Agent', role: 'Weather, hazard telemetry & severity detection' },
  { agentNumber: 2, name: 'Supply Inventory Agent', role: 'Regional supplier stock & proximity optimization' },
  { agentNumber: 3, name: 'Emergency Prioritization Agent', role: 'Population & medical urgency triage' },
  { agentNumber: 4, name: 'Route Optimization Agent', role: 'Safety-weighted A* & blocked-road avoidance' },
  { agentNumber: 5, name: 'Vehicle and Fleet Management Agent', role: 'Fleet capacity, fuel floor & terrain matching' },
  { agentNumber: 6, name: 'Logistics Coordination Agent', role: 'Central order synthesis & disruption recovery' },
  { agentNumber: 7, name: 'Human Oversight and Evaluation Agent', role: 'Mandatory safety gates, flagging & audit trail' },
];

router.get('/status', async (_req, res, next) => {
  try {
    const counts = await AgentExecutionLog.aggregate([
      {
        $group: {
          _id: '$agentName',
          runs: { $sum: 1 },
          avgDurationMs: { $avg: '$durationMs' },
          flagged: { $sum: { $cond: [{ $eq: ['$status', 'Flagged'] }, 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(counts.map((c) => [c._id, c]));
    const agents = AGENT_DEFINITIONS.map((def) => {
      const stats = countMap.get(def.name);
      return {
        ...def,
        runs: stats?.runs || 0,
        avgDurationMs: stats ? Math.round(stats.avgDurationMs) : 0,
        flaggedCount: stats?.flagged || 0,
      };
    });

    return res.json({
      aiProvider: getActiveAIProvider(),
      simulationRunning: isSimulationEnabled(),
      agents,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/logs', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.runId) filter.runId = req.query.runId;
    if (req.query.agentName) filter.agentName = req.query.agentName;

    const logs = await AgentExecutionLog.find(filter)
      .sort({ createdAt: -1, stepOrder: 1 })
      .limit(100)
      .lean();
    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
});

router.post('/simulation/toggle', requireAuth, requireRole('commander', 'operator'), (req, res) => {
  const nextState = req.body.enabled !== undefined ? Boolean(req.body.enabled) : !isSimulationEnabled();
  setSimulationEnabled(nextState);
  req.app.get('io')?.emit('simulation:toggled', { running: nextState });
  return res.json({ simulationRunning: nextState });
});

router.post('/map-briefing', async (_req, res, next) => {
  try {
    const [disasters, roadNetwork, vehicles, orders] = await Promise.all([
      DisasterEvent.find({ status: 'Active' }).lean(),
      RoadNetwork.findOne({ networkId: 'primary-grid' }).lean(),
      Vehicle.find().lean(),
      ReliefOrder.find({ status: { $in: ['Pending Approval', 'Dispatched', 'In Transit', 'Rerouted'] } }).lean(),
    ]);

    const blockedEdges = (roadNetwork?.edges || []).filter((e) => e.status === 'Blocked');
    const cautionEdges = (roadNetwork?.edges || []).filter((e) => e.status === 'Caution');

    const fallbackBriefing = async () => ({
      threatSummary: `${disasters.length} active disaster zone(s) affecting ${disasters.map((d) => d.affectedRegion).join(', ') || 'sector grid'}.`,
      bottleneckCorridors: [...blockedEdges, ...cautionEdges].map(
        (e) => `${e.from} ↔ ${e.to} (${e.status}: ${e.hazardReason || `Risk ${e.riskScore}`})`
      ),
      safeStagingHub: 'Warehouse A / Checkpoint C northern ridge corridor',
      recommendedAction:
        blockedEdges.length > 0
          ? `Avoid ${blockedEdges.length} blocked corridor(s); route ground convoys via Checkpoint C or deploy Cargo Helicopter.`
          : 'Maintain safety-weighted A* routing; monitor coastal caution segments for water rise.',
      activeVehicleCount: vehicles.filter((v) => v.status === 'In Transit').length,
      activeOrderCount: orders.length,
    });

    const { mode, data } = await runStructuredAgentLLM({
      systemPrompt:
        'You are the RESQFLOW Geospatial Tactical Map Analyst. Analyze the live disaster map telemetry, road graph hazards, vehicle positions, and relief orders. Return JSON with keys: threatSummary (string), bottleneckCorridors (array of strings), safeStagingHub (string), recommendedAction (string).',
      userPayload: {
        activeDisasters: disasters.map((d) => ({
          type: d.disasterType,
          region: d.affectedRegion,
          severity: d.severity,
          riskScore: d.riskScore,
          coords: d.location,
        })),
        blockedRoads: blockedEdges.map((e) => `${e.from} <-> ${e.to}: ${e.hazardReason}`),
        cautionRoads: cautionEdges.map((e) => `${e.from} <-> ${e.to}: ${e.hazardReason}`),
        vehicles: vehicles.map((v) => ({
          id: v.vehicleId,
          type: v.type,
          status: v.status,
          node: v.currentNodeId,
          fuel: v.fuelPercent,
        })),
        activeOrders: orders.map((o) => ({
          orderId: o.orderId,
          status: o.status,
          route: o.route,
          riskLevel: o.riskLevel,
        })),
      },
      fallbackFn: fallbackBriefing,
    });

    return res.json({
      mode,
      timestamp: new Date().toISOString(),
      briefing: {
        threatSummary: data.threatSummary || (await fallbackBriefing()).threatSummary,
        bottleneckCorridors: Array.isArray(data.bottleneckCorridors)
          ? data.bottleneckCorridors
          : (await fallbackBriefing()).bottleneckCorridors,
        safeStagingHub: data.safeStagingHub || 'Warehouse A / Checkpoint C',
        recommendedAction: data.recommendedAction || (await fallbackBriefing()).recommendedAction,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
