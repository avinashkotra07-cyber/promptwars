import { DisasterEvent } from '../models/DisasterEvent.js';
import { Supplier } from '../models/Supplier.js';
import { Vehicle } from '../models/Vehicle.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { executeAgentStep } from './baseAgent.js';
import { runDisasterMonitoringAgent } from './disasterMonitoringAgent.js';
import { runEmergencyPrioritizationAgent } from './emergencyPrioritizationAgent.js';
import { runSupplyInventoryAgent } from './supplyInventoryAgent.js';
import { runVehicleFleetAgent } from './vehicleFleetAgent.js';
import { runRouteOptimizationAgent, calculateSafeGraphRoute } from './routeOptimizationAgent.js';
import { runLogisticsCoordinationAgent } from './logisticsCoordinationAgent.js';
import { runHumanOversightAgent } from './humanOversightAgent.js';

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
}

/**
 * Centralized 7-Agent RESQFLOW Orchestrator.
 * Executes the full pipeline:
 * 1. Disaster Monitoring -> 2. Emergency Prioritization -> 3. Supply Inventory ->
 * 4. Vehicle & Fleet -> 5. Route Optimization -> 6. Logistics Coordination -> 7. Human Oversight.
 */
export async function orchestrateEmergencyResponse({
  requestId,
  telemetryOverride = null,
  emitEvent = null,
  persist = true,
}) {
  const runId = makeId('RUN');
  const request = await ReliefRequest.findOne({ requestId }).lean();
  if (!request) {
    throw new Error(`ReliefRequest ${requestId} not found`);
  }

  const [disasterEvents, suppliers, vehicles, roadNetwork] = await Promise.all([
    DisasterEvent.find({ status: 'Active' }).lean(),
    Supplier.find().lean(),
    Vehicle.find().lean(),
    RoadNetwork.findOne({ networkId: 'primary-grid' }).lean(),
  ]);

  const matchingEvent =
    disasterEvents.find((e) => e.eventId === request.disasterEventId) ||
    disasterEvents.find((e) => e.affectedRegion === request.affectedRegion) ||
    disasterEvents[0] ||
    null;

  if (emitEvent) {
    emitEvent('swarm:run_started', {
      runId,
      requestId,
      campName: request.campName,
      timestamp: new Date().toISOString(),
    });
  }

  // Step 1: Disaster Monitoring Agent
  const step1 = await executeAgentStep({
    runId,
    agentName: 'Disaster Monitoring Agent',
    agentNumber: 1,
    stepOrder: 1,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      disasterType: request.disasterType || matchingEvent?.disasterType || 'Flood',
      affectedRegion: request.affectedRegion,
      telemetry: telemetryOverride || matchingEvent?.telemetry || {},
      activeEvent: matchingEvent,
    },
    handler: runDisasterMonitoringAgent,
  });

  // Step 2: Emergency Prioritization Agent
  const step2 = await executeAgentStep({
    runId,
    agentName: 'Emergency Prioritization Agent',
    agentNumber: 3,
    stepOrder: 2,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      request,
      disasterAssessment: step1.outputPayload,
    },
    handler: runEmergencyPrioritizationAgent,
  });

  // Step 3: Supply Inventory Agent
  const step3 = await executeAgentStep({
    runId,
    agentName: 'Supply Inventory Agent',
    agentNumber: 2,
    stepOrder: 3,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      requiredSupply: request.requiredSupply,
      requestedQuantity: request.requestedQuantity,
      destinationCoords: request.coordinates,
      suppliers,
    },
    handler: runSupplyInventoryAgent,
  });

  // Step 4: Vehicle and Fleet Management Agent
  const step4 = await executeAgentStep({
    runId,
    agentName: 'Vehicle and Fleet Management Agent',
    agentNumber: 5,
    stepOrder: 4,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      requiredQuantity: request.requestedQuantity,
      requiredSupply: request.requiredSupply,
      disasterType: step1.outputPayload.disasterType,
      sourceNodeId: step3.outputPayload.sourceNodeId,
      destination: request.campName,
      vehicles,
    },
    handler: runVehicleFleetAgent,
  });

  // Step 5: Route Optimization Agent
  const startNodeId = step3.outputPayload.sourceNodeId || step4.outputPayload.currentNodeId || 'Warehouse A';
  const step5 = await executeAgentStep({
    runId,
    agentName: 'Route Optimization Agent',
    agentNumber: 4,
    stepOrder: 5,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      vehicleId: step4.outputPayload.vehicleId || 'UNASSIGNED',
      vehicleType: step4.outputPayload.vehicleType || 'Heavy Relief Truck',
      startNodeId,
      destinationNodeId: request.destinationNodeId,
      roadNetwork,
      disasterEvents,
    },
    handler: runRouteOptimizationAgent,
  });

  // Step 6: Logistics Coordination Agent
  const orderId = makeId('ORD');
  const step6 = await executeAgentStep({
    runId,
    agentName: 'Logistics Coordination Agent',
    agentNumber: 6,
    stepOrder: 6,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      orderId,
      request,
      disasterOutput: step1.outputPayload,
      priorityOutput: step2.outputPayload,
      supplyOutput: step3.outputPayload,
      vehicleOutput: step4.outputPayload,
      routeOutput: step5.outputPayload,
    },
    handler: runLogisticsCoordinationAgent,
  });

  // Step 7: Human Oversight and Evaluation Agent
  const step7 = await executeAgentStep({
    runId,
    agentName: 'Human Oversight and Evaluation Agent',
    agentNumber: 7,
    stepOrder: 7,
    emitEvent,
    persistLogs: persist,
    inputPayload: {
      proposedOrder: step6.outputPayload,
      disasterOutput: step1.outputPayload,
      priorityOutput: step2.outputPayload,
      supplyOutput: step3.outputPayload,
      vehicleOutput: step4.outputPayload,
      routeOutput: step5.outputPayload,
    },
    handler: runHumanOversightAgent,
  });

  const oversight = step7.outputPayload;
  const orderDocPayload = {
    orderId,
    requestId: request.requestId,
    disasterType: step1.outputPayload.disasterType,
    supplier: step6.outputPayload.supplier,
    supplierId: step6.outputPayload.supplierId || 'NONE',
    vehicle: step6.outputPayload.vehicle,
    destination: step6.outputPayload.destination,
    destinationNodeId: request.destinationNodeId,
    requiredSupply: request.requiredSupply,
    quantity: step6.outputPayload.quantity,
    route: step6.outputPayload.route,
    estimatedTime: step6.outputPayload.estimatedTime,
    riskLevel: step6.outputPayload.riskLevel,
    safetyScore: step6.outputPayload.safetyScore,
    status: oversight.finalOrderStatus,
    oversight: {
      decision: oversight.decision,
      requiresHumanApproval: oversight.requiresHumanApproval,
      reasons: oversight.reasons,
      safetyConstraintsChecked: oversight.safetyConstraintsChecked,
      approvedBy: oversight.decision === 'Approved' ? 'Autonomous Oversight Policy' : null,
      reviewedAt: oversight.decision === 'Approved' ? new Date() : null,
    },
    orchestrationRunId: runId,
    timeline: [
      {
        timestamp: new Date(),
        event: `7-Agent Swarm evaluated request (${step2.outputPayload.priority} priority) -> ${oversight.finalOrderStatus}`,
        actor: 'Logistics Coordination Agent',
      },
    ],
  };

  let savedOrder = orderDocPayload;
  if (persist) {
    savedOrder = await ReliefOrder.create(orderDocPayload);

    await ReliefRequest.updateOne(
      { requestId: request.requestId },
      {
        priority: step2.outputPayload.priority,
        priorityScore: step2.outputPayload.priorityScore,
        priorityReason: step2.outputPayload.reason,
        status:
          oversight.finalOrderStatus === 'Dispatched'
            ? 'Dispatched'
            : oversight.finalOrderStatus === 'Pending Approval'
            ? 'Awaiting Approval'
            : 'Rejected',
      }
    );

    // If autonomously approved and dispatched, allocate vehicle and reserve inventory
    if (oversight.finalOrderStatus === 'Dispatched') {
      await allocateResourcesForOrder(savedOrder, roadNetwork);
    }
  }

  const pipelineSummary = {
    runId,
    order: savedOrder,
    steps: [step1, step2, step3, step4, step5, step6, step7],
  };

  if (emitEvent) {
    emitEvent('swarm:run_completed', pipelineSummary);
  }

  return pipelineSummary;
}

/**
 * Reserves supplier stock and puts the assigned vehicle into active transit along the route.
 */
export async function allocateResourcesForOrder(order, roadNetworkDoc = null) {
  const roadNetwork = roadNetworkDoc || (await RoadNetwork.findOne({ networkId: 'primary-grid' }).lean());
  const startNode = roadNetwork?.nodes?.find((n) => n.nodeId === order.route?.[0]);

  await Vehicle.updateOne(
    { vehicleId: order.vehicle },
    {
      status: 'In Transit',
      assignedOrderId: order.orderId,
      destination: order.destination,
      currentRoute: order.route,
      routeProgress: 5,
      ...(startNode ? { currentNodeId: startNode.nodeId, position: { lat: startNode.lat, lng: startNode.lng } } : {}),
    }
  );

  await Supplier.updateOne(
    { supplierId: order.supplierId, 'inventory.supplyType': order.requiredSupply },
    { $inc: { 'inventory.$.quantity': -Math.abs(order.quantity) } }
  );
}

/**
 * Re-evaluates all active In-Transit / Dispatched orders when a road becomes Blocked or weather degrades.
 * Reroutes affected vehicles autonomously and flags for Human Oversight if route safety drops.
 */
export async function handleDisruptionAndReroute({ edgeId, reason, emitEvent = null }) {
  const [roadNetwork, disasterEvents, activeOrders] = await Promise.all([
    RoadNetwork.findOne({ networkId: 'primary-grid' }).lean(),
    DisasterEvent.find({ status: 'Active' }).lean(),
    ReliefOrder.find({ status: { $in: ['Dispatched', 'In Transit', 'Rerouted'] } }),
  ]);

  const blockedEdge = roadNetwork?.edges?.find((e) => e.edgeId === edgeId);
  if (!blockedEdge) return { affectedOrders: [] };

  const affectedOrders = [];

  for (const order of activeOrders) {
    const route = order.route || [];
    let usesBlockedEdge = false;
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i];
      const b = route[i + 1];
      if ((a === blockedEdge.from && b === blockedEdge.to) || (a === blockedEdge.to && b === blockedEdge.from)) {
        usesBlockedEdge = true;
        break;
      }
    }

    if (!usesBlockedEdge) continue;

    const vehicle = await Vehicle.findOne({ vehicleId: order.vehicle }).lean();
    const startNodeId = vehicle?.currentNodeId || order.route[0];
    const newRouteResult = calculateSafeGraphRoute({
      startNodeId,
      destinationNodeId: order.destinationNodeId,
      roadNetwork,
      disasterEvents,
      vehicleType: vehicle?.type || 'Heavy Relief Truck',
    });

    const runId = makeId('REROUTE');
    await executeAgentStep({
      runId,
      agentName: 'Route Optimization Agent',
      agentNumber: 4,
      stepOrder: 1,
      emitEvent,
      inputPayload: { orderId: order.orderId, blockedEdge: blockedEdge.edgeId, reason },
      handler: async () => ({
        mode: 'deterministic',
        status: newRouteResult.found ? 'Warning' : 'Error',
        output: newRouteResult,
        reasoning: newRouteResult.found
          ? `Disruption on ${blockedEdge.from} <-> ${blockedEdge.to}. Rerouted ${order.vehicle} via [${newRouteResult.route.join(' -> ')}] (safety ${newRouteResult.safetyScore}/100).`
          : `No alternative safe route after blockage on ${blockedEdge.from} <-> ${blockedEdge.to}.`,
      }),
    });

    if (newRouteResult.found) {
      order.route = newRouteResult.route;
      order.estimatedTime = newRouteResult.estimatedTime;
      order.riskLevel = newRouteResult.riskLevel;
      order.safetyScore = newRouteResult.safetyScore;
      order.status = newRouteResult.riskLevel === 'High' || newRouteResult.riskLevel === 'Critical' ? 'Pending Approval' : 'Rerouted';
      order.timeline.push({
        timestamp: new Date(),
        event: `Autonomous reroute triggered (${reason}): ${newRouteResult.route.join(' -> ')}`,
        actor: 'Route Optimization & Logistics Agent',
      });
      if (order.status === 'Pending Approval') {
        order.oversight.decision = 'Flagged';
        order.oversight.requiresHumanApproval = true;
        order.oversight.reasons.push(`Rerouted corridor has ${newRouteResult.riskLevel} risk after disruption.`);
      }
      await order.save();

      await Vehicle.updateOne(
        { vehicleId: order.vehicle },
        { currentRoute: newRouteResult.route, status: order.status === 'Pending Approval' ? 'Delayed' : 'In Transit' }
      );
      affectedOrders.push(order);
    } else {
      order.status = 'Pending Approval';
      order.oversight.decision = 'Flagged';
      order.oversight.requiresHumanApproval = true;
      order.oversight.reasons.push(`Road blockage severed route for ${order.orderId}; manual airlift or reassignment required.`);
      order.timeline.push({
        timestamp: new Date(),
        event: `Halted for Human Oversight: no safe ground corridor after ${blockedEdge.edgeId} blockage.`,
        actor: 'Human Oversight Agent',
      });
      await order.save();
      await Vehicle.updateOne({ vehicleId: order.vehicle }, { status: 'Delayed' });
      affectedOrders.push(order);
    }
  }

  return { affectedOrders };
}
