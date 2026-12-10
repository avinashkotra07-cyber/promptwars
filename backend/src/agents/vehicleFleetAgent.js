import { runStructuredAgentLLM } from './aiProvider.js';

/**
 * Agent 5 (Spec) / Step 4 (Workflow): Vehicle and Fleet Management Agent
 * Evaluates fleet availability, capacity, fuel reserves, terrain suitability, and delayed units.
 */
export async function runVehicleFleetAgent(input) {
  const {
    requiredQuantity,
    requiredSupply,
    disasterType,
    sourceNodeId,
    destination,
    vehicles = [],
  } = input;

  const deterministicEval = () => {
    const delayedVehicles = vehicles
      .filter((v) => v.status === 'Delayed' || v.status === 'Maintenance' || v.fuelPercent < 25)
      .map((v) => ({
        vehicleId: v.vehicleId,
        callSign: v.callSign,
        status: v.status,
        fuelPercent: v.fuelPercent,
        reason: v.fuelPercent < 25 ? 'Fuel below 25% safety floor' : `Status: ${v.status}`,
      }));

    const eligible = vehicles
      .filter(
        (v) =>
          v.status === 'Available' &&
          v.capacity >= requiredQuantity &&
          v.fuelPercent >= 25
      )
      .map((v) => {
        let score = 50;
        if (v.currentNodeId === sourceNodeId) score += 28;
        if (v.fuelPercent >= 70) score += 12;
        if (disasterType === 'Flood' && (v.type === 'Amphibious Carrier' || v.type === 'All-Terrain 4x4')) {
          score += 18;
        }
        if (requiredSupply === 'Medicines' && v.type === 'Medical Van') {
          score += 16;
        }
        if (v.type === 'Cargo Helicopter' && disasterType === 'Earthquake') {
          score += 15;
        }
        // Prefer tighter capacity fit rather than wasting huge truck on tiny load unless needed
        const capRatio = requiredQuantity / v.capacity;
        score += Math.round(capRatio * 10);

        return { vehicle: v, score };
      })
      .sort((a, b) => b.score - a.score);

    const chosen = eligible[0]?.vehicle || null;

    if (!chosen) {
      return {
        vehicleId: null,
        callSign: null,
        vehicleType: null,
        status: 'Unavailable',
        capacity: 0,
        fuelPercent: 0,
        currentNodeId: null,
        destination,
        delayedVehicles,
      };
    }

    return {
      vehicleId: chosen.vehicleId,
      callSign: chosen.callSign,
      vehicleType: chosen.type,
      status: 'Assigned',
      capacity: chosen.capacity,
      fuelPercent: chosen.fuelPercent,
      currentNodeId: chosen.currentNodeId,
      destination,
      delayedVehicles,
    };
  };

  const det = deterministicEval();
  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Vehicle & Fleet Management Agent. Confirm vehicle assignment JSON: vehicleId, status (Assigned|Unavailable), capacity, destination.',
    userPayload: { selected: det, requiredQuantity, disasterType },
    fallbackFn: async () => det,
  });

  const output = {
    ...det,
    status: det.vehicleId ? 'Assigned' : data.status || 'Unavailable',
  };

  return {
    mode,
    status: output.vehicleId ? 'Success' : 'Warning',
    output,
    reasoning: output.vehicleId
      ? `Assigned ${output.vehicleId} (${output.callSign}, ${output.vehicleType}, cap=${output.capacity}, fuel=${output.fuelPercent}%) for delivery to ${destination}.`
      : `No eligible vehicle found for quantity ${requiredQuantity}; ${det.delayedVehicles.length} units unavailable/delayed.`,
  };
}
