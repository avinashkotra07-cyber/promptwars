import { DisasterEvent } from '../models/DisasterEvent.js';
import { Vehicle } from '../models/Vehicle.js';
import { RoadNetwork } from '../models/RoadNetwork.js';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { AgentExecutionLog } from '../models/AgentExecutionLog.js';

let simTimer = null;
let simEnabled = true;

function interpolateRoutePosition(route, progressPct, nodeMap) {
  if (!route || route.length === 0) return null;
  if (route.length === 1) {
    const n = nodeMap.get(route[0]);
    return n ? { lat: n.lat, lng: n.lng, nearestNodeId: n.nodeId } : null;
  }

  const totalSegments = route.length - 1;
  const clamped = Math.max(0, Math.min(100, progressPct));
  const scaled = (clamped / 100) * totalSegments;
  const segIndex = Math.min(totalSegments - 1, Math.floor(scaled));
  const t = scaled - segIndex;

  const fromNode = nodeMap.get(route[segIndex]);
  const toNode = nodeMap.get(route[segIndex + 1]);
  if (!fromNode || !toNode) return null;

  return {
    lat: Number((fromNode.lat + (toNode.lat - fromNode.lat) * t).toFixed(5)),
    lng: Number((fromNode.lng + (toNode.lng - fromNode.lng) * t).toFixed(5)),
    nearestNodeId: t >= 0.5 ? toNode.nodeId : fromNode.nodeId,
  };
}

/**
 * Advances active vehicles along their assigned routes, drains fuel slightly,
 * marks orders Delivered upon reaching 100%, and fluctuates disaster telemetry subtly.
 */
export async function runSimulationTick(io) {
  if (!simEnabled) return;

  try {
    const [roadNetwork, transitVehicles, disasters] = await Promise.all([
      RoadNetwork.findOne({ networkId: 'primary-grid' }).lean(),
      Vehicle.find({ status: 'In Transit' }),
      DisasterEvent.find({ status: 'Active' }),
    ]);

    const nodeMap = new Map((roadNetwork?.nodes || []).map((n) => [n.nodeId, n]));
    let stateChanged = false;

    for (const vehicle of transitVehicles) {
      if (!vehicle.currentRoute || vehicle.currentRoute.length < 2) continue;

      const step = vehicle.type === 'Cargo Helicopter' ? 24 : 14;
      const nextProgress = Math.min(100, (vehicle.routeProgress || 0) + step);
      const pos = interpolateRoutePosition(vehicle.currentRoute, nextProgress, nodeMap);

      vehicle.routeProgress = nextProgress;
      vehicle.fuelPercent = Math.max(10, Number((vehicle.fuelPercent - 0.8).toFixed(1)));
      if (pos) {
        vehicle.position = { lat: pos.lat, lng: pos.lng };
        vehicle.currentNodeId = pos.nearestNodeId;
      }

      if (nextProgress >= 100) {
        const completedOrderId = vehicle.assignedOrderId;
        vehicle.status = 'Available';
        vehicle.assignedOrderId = null;
        vehicle.destination = null;
        vehicle.routeProgress = 0;

        if (completedOrderId) {
          const order = await ReliefOrder.findOne({ orderId: completedOrderId });
          if (order && order.status !== 'Delivered') {
            order.status = 'Delivered';
            order.timeline.push({
              timestamp: new Date(),
              event: `Delivery completed at ${order.destination} by ${vehicle.vehicleId}`,
              actor: 'Vehicle & Fleet Management Agent',
            });
            await order.save();
            await ReliefRequest.updateOne({ requestId: order.requestId }, { status: 'Delivered' });

            await AgentExecutionLog.create({
              runId: order.orchestrationRunId,
              agentName: 'Logistics Coordination Agent',
              agentNumber: 6,
              stepOrder: 8,
              status: 'Success',
              mode: 'deterministic',
              inputPayload: { orderId: order.orderId, vehicleId: vehicle.vehicleId },
              outputPayload: { status: 'Delivered', destination: order.destination },
              reasoning: `Confirmed arrival of ${order.quantity} ${order.requiredSupply} at ${order.destination}.`,
              durationMs: 4,
              safetyChecksPassed: true,
            });
          }
        }
      }

      await vehicle.save();
      stateChanged = true;
    }

    // Subtle weather telemetry pulse on active disasters
    for (const evt of disasters) {
      const deltaRain = Math.round((Math.random() - 0.48) * 6);
      const deltaWind = Math.round((Math.random() - 0.48) * 4);
      evt.telemetry.rainfallMmHr = Math.max(0, (evt.telemetry.rainfallMmHr || 0) + deltaRain);
      evt.telemetry.windSpeedKmh = Math.max(5, (evt.telemetry.windSpeedKmh || 20) + deltaWind);
      await evt.save();
    }

    if (io && (stateChanged || disasters.length > 0)) {
      io.emit('telemetry:tick', {
        timestamp: new Date().toISOString(),
        vehiclesUpdated: transitVehicles.length,
        disastersMonitored: disasters.length,
      });
    }
  } catch (err) {
    console.warn('[Simulation Tick]', err.message);
  }
}

export function startSimulationLoop(io, intervalMs = 4500) {
  stopSimulationLoop();
  simTimer = setInterval(() => {
    runSimulationTick(io);
  }, intervalMs);
}

export function stopSimulationLoop() {
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
}

export function setSimulationEnabled(enabled) {
  simEnabled = Boolean(enabled);
  return simEnabled;
}

export function isSimulationEnabled() {
  return simEnabled;
}
