import { runStructuredAgentLLM } from './aiProvider.js';

/**
 * Agent 6: Logistics Coordination Agent
 * Central decision coordinator synthesizing disaster, priority, supply, vehicle, and route intelligence.
 */
export async function runLogisticsCoordinationAgent(input) {
  const {
    orderId,
    request,
    disasterOutput,
    priorityOutput,
    supplyOutput,
    vehicleOutput,
    routeOutput,
  } = input;

  const deterministicEval = () => {
    const canFulfill =
      Boolean(supplyOutput?.recommendedSupplierId) &&
      Boolean(vehicleOutput?.vehicleId) &&
      Boolean(routeOutput?.found);

    return {
      orderId,
      requestId: request.requestId,
      disasterType: disasterOutput.disasterType,
      priority: priorityOutput.priority,
      supplier: supplyOutput.recommendedSupplier,
      supplierId: supplyOutput.recommendedSupplierId,
      vehicle: vehicleOutput.vehicleId || 'UNASSIGNED',
      destination: request.campName || request.destinationNodeId,
      destinationNodeId: request.destinationNodeId,
      requiredSupply: request.requiredSupply,
      quantity: Math.min(request.requestedQuantity, supplyOutput.availableQuantity || request.requestedQuantity),
      route: routeOutput.route || [],
      estimatedTime: routeOutput.estimatedTime || 0,
      riskLevel: routeOutput.riskLevel || 'Critical',
      safetyScore: routeOutput.safetyScore ?? 0,
      status: canFulfill ? 'Proposed' : 'Blocked',
    };
  };

  const det = deterministicEval();
  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Logistics Coordination Agent. Synthesize supplier, vehicle, route, and priority into a relief order JSON with keys: orderId, requestId, supplier, vehicle, destination, status.',
    userPayload: {
      proposedOrder: det,
      disasterOutput,
      priorityOutput,
      supplyAvailability: supplyOutput.availability,
      routeSafetyScore: routeOutput.safetyScore,
    },
    fallbackFn: async () => det,
  });

  const output = {
    ...det,
    status: det.status,
    coordinationSummary:
      data.coordinationSummary ||
      `Coordinated ${det.supplier} -> ${det.vehicle} via [${det.route.join(' -> ')}] for ${det.requestId}.`,
  };

  return {
    mode,
    status: det.status === 'Proposed' ? 'Success' : 'Warning',
    output,
    reasoning: output.coordinationSummary,
  };
}
