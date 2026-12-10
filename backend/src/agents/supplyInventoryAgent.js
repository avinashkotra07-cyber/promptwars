import { runStructuredAgentLLM } from './aiProvider.js';

function haversineKm(a, b) {
  if (!a || !b) return 15;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/**
 * Agent 2 (Spec) / Step 3 (Workflow): Supply Inventory Agent
 * Identifies available essential supplies and selects optimal nearby supplier.
 */
export async function runSupplyInventoryAgent(input) {
  const { requiredSupply, requestedQuantity, suppliers = [], destinationCoords } = input;

  const deterministicEval = () => {
    const candidates = suppliers
      .filter((s) => s.status !== 'Offline')
      .map((s) => {
        const item = (s.inventory || []).find((i) => i.supplyType === requiredSupply);
        const qty = item ? item.quantity : 0;
        const minThreshold = item ? item.minThreshold : 200;
        const distKm = haversineKm(s.location, destinationCoords);
        const sufficient = qty >= requestedQuantity;
        const reserveSafe = qty - requestedQuantity >= minThreshold;
        const score =
          (sufficient ? 50 : qty > 0 ? 15 : 0) +
          (reserveSafe ? 20 : 0) +
          Math.max(0, 25 - distKm * 1.4) +
          (s.reliabilityScore || 90) * 0.05;

        return {
          supplierId: s.supplierId,
          name: s.name,
          nodeId: s.nodeId,
          availableQuantity: qty,
          minThreshold,
          distanceKm: Number(distKm.toFixed(1)),
          sufficient,
          reserveSafe,
          score: Number(score.toFixed(1)),
        };
      })
      .sort((a, b) => b.score - a.score);

    const best = candidates[0];
    if (!best || best.availableQuantity <= 0) {
      return {
        requiredSupply,
        availableQuantity: 0,
        recommendedSupplier: 'None Available',
        recommendedSupplierId: null,
        sourceNodeId: null,
        availability: 'Unavailable',
        reserveWarning: true,
        candidates,
      };
    }

    let availability = 'Available';
    if (best.availableQuantity < requestedQuantity) {
      availability = 'Partial';
    } else if (!best.reserveSafe) {
      availability = 'Low Reserve';
    }

    return {
      requiredSupply,
      availableQuantity: best.availableQuantity,
      recommendedSupplier: best.name,
      recommendedSupplierId: best.supplierId,
      sourceNodeId: best.nodeId,
      availability,
      reserveWarning: !best.reserveSafe,
      candidates: candidates.slice(0, 3),
    };
  };

  const det = deterministicEval();
  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Supply Inventory Agent. Given ranked supplier candidates, return JSON with keys: requiredSupply, availableQuantity, recommendedSupplier, availability (Available|Partial|Low Reserve|Unavailable).',
    userPayload: { requiredSupply, requestedQuantity, rankedCandidates: det.candidates },
    fallbackFn: async () => det,
  });

  const output = {
    requiredSupply: data.requiredSupply || det.requiredSupply,
    availableQuantity: det.availableQuantity,
    recommendedSupplier: det.recommendedSupplier,
    recommendedSupplierId: det.recommendedSupplierId,
    sourceNodeId: det.sourceNodeId,
    availability: det.availability,
    reserveWarning: det.reserveWarning,
    candidates: det.candidates,
  };

  return {
    mode,
    status: output.availability === 'Available' ? 'Success' : 'Warning',
    output,
    reasoning: `Selected ${output.recommendedSupplier} (${output.sourceNodeId || 'N/A'}) with ${output.availableQuantity} units of ${output.requiredSupply} (${output.availability}).`,
  };
}
