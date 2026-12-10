import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { seedDatabase, INITIAL_NODES, INITIAL_EDGES } from '../src/services/seedService.js';
import { calculateSafeGraphRoute } from '../src/agents/routeOptimizationAgent.js';
import { runHumanOversightAgent } from '../src/agents/humanOversightAgent.js';
import { orchestrateEmergencyResponse, handleDisruptionAndReroute } from '../src/agents/orchestrator.js';
import { RoadNetwork } from '../src/models/RoadNetwork.js';
import { ReliefOrder } from '../src/models/ReliefOrder.js';
import { AgentExecutionLog } from '../src/models/AgentExecutionLog.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  process.env.USE_IN_MEMORY_DB = 'true';
  process.env.AI_PROVIDER = 'deterministic';
  await connectDatabase();
  await seedDatabase({ force: true });

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
});

test('Route Optimization Agent prioritizes safety over raw speed and avoids blocked roads', () => {
  const edges = INITIAL_EDGES.map((e) => ({ ...e }));
  // Block Checkpoint B -> Relief Camp A
  const blocked = edges.find((e) => e.edgeId === 'E-CB-RA');
  blocked.status = 'Blocked';
  blocked.hazardReason = 'Bridge submerged';

  const result = calculateSafeGraphRoute({
    startNodeId: 'Warehouse A',
    destinationNodeId: 'Relief Camp A',
    roadNetwork: { nodes: INITIAL_NODES, edges },
    disasterEvents: [],
    vehicleType: 'Heavy Relief Truck',
  });

  assert.equal(result.found, true);
  assert.ok(result.route.includes('Warehouse A'));
  assert.equal(result.route[result.route.length - 1], 'Relief Camp A');
  // Must not traverse Checkpoint B -> Relief Camp A directly
  for (let i = 0; i < result.route.length - 1; i++) {
    const pair = `${result.route[i]}->${result.route[i + 1]}`;
    assert.notEqual(pair, 'Checkpoint B->Relief Camp A');
  }
  assert.ok(result.blockedRoadsAvoided.length >= 1);
});

test('Human Oversight Agent enforces mandatory safety constraints and flags high-risk routes', async () => {
  // Mandatory block when fuel < 25%
  const blockedResult = await runHumanOversightAgent({
    proposedOrder: { orderId: 'ORD-TEST-1', route: ['Warehouse A', 'Relief Camp A'], quantity: 200 },
    disasterOutput: { riskScore: 80 },
    supplyOutput: { recommendedSupplierId: 'SUP-A', recommendedSupplier: 'Supplier A', availability: 'Available' },
    vehicleOutput: { vehicleId: 'VEH001', capacity: 1000, fuelPercent: 18 },
    routeOutput: { found: true, riskLevel: 'Low', safetyScore: 88, cautionSegments: [] },
  });
  assert.equal(blockedResult.output.decision, 'Rejected');
  assert.equal(blockedResult.output.hardBlock, true);
  assert.equal(blockedResult.safetyChecksPassed, false);

  // Flag high-risk corridor for human approval
  const flaggedResult = await runHumanOversightAgent({
    proposedOrder: { orderId: 'ORD-TEST-2', route: ['Warehouse A', 'Checkpoint B', 'Relief Camp A'], quantity: 200 },
    disasterOutput: { riskScore: 95 },
    supplyOutput: { recommendedSupplierId: 'SUP-A', recommendedSupplier: 'Supplier A', availability: 'Available' },
    vehicleOutput: { vehicleId: 'VEH001', capacity: 1000, fuelPercent: 85 },
    routeOutput: { found: true, riskLevel: 'High', safetyScore: 52, cautionSegments: ['Checkpoint B -> Relief Camp A'] },
  });
  assert.equal(flaggedResult.output.decision, 'Flagged');
  assert.equal(flaggedResult.output.requiresHumanApproval, true);
  assert.equal(flaggedResult.output.finalOrderStatus, 'Pending Approval');
});

test('Full 7-agent orchestrator executes workflow and logs all 7 structured steps', async () => {
  const result = await orchestrateEmergencyResponse({ requestId: 'REQ001' });

  assert.ok(result.runId);
  assert.equal(result.steps.length, 7);
  assert.equal(result.steps[0].agentName, 'Disaster Monitoring Agent');
  assert.equal(result.steps[6].agentName, 'Human Oversight and Evaluation Agent');
  assert.ok(result.order.orderId.startsWith('ORD-'));
  assert.ok(result.order.route.length >= 2);

  const logs = await AgentExecutionLog.find({ runId: result.runId }).lean();
  assert.equal(logs.length, 7);

  const savedOrder = await ReliefOrder.findOne({ orderId: result.order.orderId }).lean();
  assert.ok(savedOrder);
});

test('Disruption handling autonomously reroutes active orders when a road segment is blocked', async () => {
  // Ensure an active dispatched order traverses E-CC-RA or E-WA-CC
  const orders = await ReliefOrder.find({ status: { $in: ['Dispatched', 'In Transit'] } }).lean();
  if (orders.length > 0 && orders[0].route.length >= 2) {
    const firstOrder = orders[0];
    const from = firstOrder.route[0];
    const to = firstOrder.route[1];
    const net = await RoadNetwork.findOne({ networkId: 'primary-grid' });
    const targetEdge = net.edges.find(
      (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from)
    );
    if (targetEdge) {
      targetEdge.status = 'Blocked';
      targetEdge.hazardReason = 'Flash flood washout';
      await net.save();

      const reroute = await handleDisruptionAndReroute({
        edgeId: targetEdge.edgeId,
        reason: 'Flash flood washout',
      });
      assert.ok(reroute.affectedOrders.length >= 1);
    }
  }
});

test('JWT Authentication and REST API endpoints operate properly', async () => {
  // Unauthenticated mutation should fail with 401
  const unauthRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destinationNodeId: 'Relief Camp B', requiredSupply: 'Food Rations', requestedQuantity: 250 }),
  });
  assert.equal(unauthRes.status, 401);

  // Login with seeded commander
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'commander@resqflow.ai', password: 'resqflow123' }),
  });
  assert.equal(loginRes.status, 200);
  const { token, user } = await loginRes.json();
  assert.ok(token);
  assert.equal(user.role, 'commander');

  // Overview endpoint
  const overviewRes = await fetch(`${baseUrl}/api/dashboard/overview`);
  assert.equal(overviewRes.status, 200);
  const overview = await overviewRes.json();
  assert.ok(overview.suppliers.length >= 3);
  assert.ok(overview.vehicles.length >= 5);
  assert.ok(overview.roadNetwork.edges.length >= 15);
});
