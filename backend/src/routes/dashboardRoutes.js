import express from 'express';
import { DisasterEvent } from '../models/DisasterEvent.js';
import { Supplier } from '../models/Supplier.js';
import { Vehicle } from '../models/Vehicle.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { AgentExecutionLog } from '../models/AgentExecutionLog.js';
import { getActiveAIProvider } from '../agents/aiProvider.js';
import { getDatabaseMode } from '../config/db.js';
import { isSimulationEnabled } from '../services/simulationService.js';
import { seedDatabase } from '../services/seedService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/overview', async (_req, res, next) => {
  try {
    const [disasters, suppliers, vehicles, roadNetwork, requests, orders, logs] = await Promise.all([
      DisasterEvent.find().sort({ createdAt: -1 }).lean(),
      Supplier.find().sort({ supplierId: 1 }).lean(),
      Vehicle.find().sort({ vehicleId: 1 }).lean(),
      RoadNetwork.findOne({ networkId: 'primary-grid' }).lean(),
      ReliefRequest.find().sort({ priorityScore: -1, createdAt: -1 }).lean(),
      ReliefOrder.find().sort({ createdAt: -1 }).lean(),
      AgentExecutionLog.find().sort({ createdAt: -1 }).limit(80).lean(),
    ]);

    const pendingApprovals = orders.filter((o) => o.status === 'Pending Approval').length;
    const activeDeliveries = orders.filter((o) => ['Dispatched', 'In Transit', 'Rerouted'].includes(o.status)).length;
    const completedDeliveries = orders.filter((o) => o.status === 'Delivered').length;
    const blockedRoads = (roadNetwork?.edges || []).filter((e) => e.status === 'Blocked').length;

    return res.json({
      disasters,
      suppliers,
      vehicles,
      roadNetwork,
      requests,
      orders,
      logs,
      metrics: {
        activeDisasters: disasters.filter((d) => d.status === 'Active').length,
        pendingRequests: requests.filter((r) => r.status === 'Pending' || r.status === 'Awaiting Approval').length,
        activeDeliveries,
        completedDeliveries,
        pendingApprovals,
        availableVehicles: vehicles.filter((v) => v.status === 'Available').length,
        blockedRoads,
      },
      system: {
        aiProvider: getActiveAIProvider(),
        dbMode: getDatabaseMode(),
        simulationRunning: isSimulationEnabled(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    await seedDatabase({ force: true });
    req.app.get('io')?.emit('system:reset', { timestamp: new Date().toISOString() });
    return res.json({ ok: true, message: 'Scenario reset to initial tactical baseline.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
