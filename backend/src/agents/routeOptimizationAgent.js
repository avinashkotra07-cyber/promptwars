import { runStructuredAgentLLM } from './aiProvider.js';

function haversineKm(a, b) {
  if (!a || !b) return 0;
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
 * Safety-first A* / Dijkstra weighted graph pathfinding.
 * Edge weights heavily penalize hazard risk and disaster zone overlap so safety always beats raw speed.
 */
export function calculateSafeGraphRoute({
  startNodeId,
  destinationNodeId,
  roadNetwork,
  disasterEvents = [],
  vehicleType = 'Heavy Relief Truck',
}) {
  const nodes = roadNetwork?.nodes || [];
  const edges = roadNetwork?.edges || [];
  const nodeMap = new Map(nodes.map((n) => [n.nodeId, n]));

  if (!nodeMap.has(startNodeId) || !nodeMap.has(destinationNodeId)) {
    return {
      found: false,
      route: [],
      estimatedTime: 0,
      distanceKm: 0,
      riskLevel: 'Critical',
      safetyScore: 0,
      blockedRoadsAvoided: [],
      cautionSegments: [],
    };
  }

  // Build adjacency list
  const adj = new Map();
  for (const n of nodes) adj.set(n.nodeId, []);

  const blockedRoadsAvoided = [];
  for (const edge of edges) {
    if (edge.status === 'Blocked') {
      blockedRoadsAvoided.push(`${edge.from} <-> ${edge.to} (${edge.hazardReason || 'Blocked'})`);
      continue;
    }

    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    const mid = fromNode && toNode
      ? { lat: (fromNode.lat + toNode.lat) / 2, lng: (fromNode.lng + toNode.lng) / 2 }
      : null;

    let disasterPenalty = 0;
    for (const evt of disasterEvents) {
      if (evt.status !== 'Active' || !mid || !evt.location) continue;
      const distToCenter = haversineKm(mid, evt.location);
      if (distToCenter <= (evt.location.radiusKm || 5) * 1.15) {
        disasterPenalty += Math.round((evt.riskScore || 50) * 0.45);
      }
    }

    const effectiveRisk = Math.min(100, (edge.riskScore || 10) + disasterPenalty);
    // Safety-prioritized composite cost: risk penalty outweighs base minutes
    const safetyWeight = edge.baseTimeMin + effectiveRisk * 2.4 + (edge.status === 'Caution' ? 25 : 0);

    adj.get(edge.from)?.push({
      to: edge.to,
      edge,
      effectiveRisk,
      weight: safetyWeight,
    });
    adj.get(edge.to)?.push({
      to: edge.from,
      edge,
      effectiveRisk,
      weight: safetyWeight,
    });
  }

  // A* Search
  const destNode = nodeMap.get(destinationNodeId);
  const openSet = new Set([startNodeId]);
  const cameFrom = new Map();
  const gScore = new Map([[startNodeId, 0]]);
  const fScore = new Map([
    [startNodeId, haversineKm(nodeMap.get(startNodeId), destNode) * 0.8],
  ]);

  while (openSet.size > 0) {
    let current = null;
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (current === destinationNodeId) {
      const route = [current];
      const usedEdges = [];
      while (cameFrom.has(current)) {
        const prev = cameFrom.get(current);
        usedEdges.unshift(prev.edgeInfo);
        current = prev.node;
        route.unshift(current);
      }

      const distanceKm = Number(
        usedEdges.reduce((sum, e) => sum + e.edge.distanceKm, 0).toFixed(1)
      );
      const speedFactor = vehicleType === 'Cargo Helicopter' ? 0.45 : vehicleType === 'Medical Van' ? 0.88 : 1;
      const estimatedTime = Math.max(
        5,
        Math.round(usedEdges.reduce((sum, e) => sum + e.edge.baseTimeMin, 0) * speedFactor)
      );

      const maxEdgeRisk = usedEdges.reduce((m, e) => Math.max(m, e.effectiveRisk), 0);
      const avgEdgeRisk = usedEdges.length
        ? usedEdges.reduce((s, e) => s + e.effectiveRisk, 0) / usedEdges.length
        : 0;
      const compositeRisk = Math.round(maxEdgeRisk * 0.65 + avgEdgeRisk * 0.35);
      const safetyScore = Math.max(5, Math.min(100, 100 - compositeRisk));

      let riskLevel = 'Low';
      if (compositeRisk >= 70) riskLevel = 'Critical';
      else if (compositeRisk >= 48) riskLevel = 'High';
      else if (compositeRisk >= 26) riskLevel = 'Moderate';

      const cautionSegments = usedEdges
        .filter((e) => e.edge.status === 'Caution' || e.effectiveRisk >= 40)
        .map((e) => `${e.edge.from} -> ${e.edge.to} (${e.edge.hazardReason || `Risk ${e.effectiveRisk}`})`);

      return {
        found: true,
        route,
        estimatedTime,
        distanceKm,
        riskLevel,
        safetyScore,
        blockedRoadsAvoided,
        cautionSegments,
      };
    }

    openSet.delete(current);
    const neighbors = adj.get(current) || [];
    for (const neighbor of neighbors) {
      const tentativeG = (gScore.get(current) ?? Infinity) + neighbor.weight;
      if (tentativeG < (gScore.get(neighbor.to) ?? Infinity)) {
        cameFrom.set(neighbor.to, { node: current, edgeInfo: neighbor });
        gScore.set(neighbor.to, tentativeG);
        const h = haversineKm(nodeMap.get(neighbor.to), destNode) * 0.8;
        fScore.set(neighbor.to, tentativeG + h);
        openSet.add(neighbor.to);
      }
    }
  }

  // Helicopter air-corridor fallback if ground routes are all severed
  if (vehicleType === 'Cargo Helicopter') {
    const dist = haversineKm(nodeMap.get(startNodeId), destNode);
    return {
      found: true,
      route: [startNodeId, destinationNodeId],
      estimatedTime: Math.max(8, Math.round((dist / 110) * 60)),
      distanceKm: Number(dist.toFixed(1)),
      riskLevel: 'Moderate',
      safetyScore: 72,
      blockedRoadsAvoided,
      cautionSegments: ['Air corridor active due to severed ground segments'],
    };
  }

  return {
    found: false,
    route: [],
    estimatedTime: 0,
    distanceKm: 0,
    riskLevel: 'Critical',
    safetyScore: 0,
    blockedRoadsAvoided,
    cautionSegments: ['No unobstructed ground corridor available'],
  };
}

/**
 * Agent 4 (Spec) / Step 5 (Workflow): Route Optimization Agent
 */
export async function runRouteOptimizationAgent(input) {
  const {
    vehicleId,
    vehicleType,
    startNodeId,
    destinationNodeId,
    roadNetwork,
    disasterEvents = [],
  } = input;

  const deterministicEval = () => {
    const computed = calculateSafeGraphRoute({
      startNodeId,
      destinationNodeId,
      roadNetwork,
      disasterEvents,
      vehicleType,
    });

    return {
      vehicleId,
      origin: startNodeId,
      destination: destinationNodeId,
      route: computed.route,
      estimatedTime: computed.estimatedTime,
      distanceKm: computed.distanceKm,
      riskLevel: computed.riskLevel,
      safetyScore: computed.safetyScore,
      found: computed.found,
      blockedRoadsAvoided: computed.blockedRoadsAvoided,
      cautionSegments: computed.cautionSegments,
      algorithm: 'Safety-Weighted A* Pathfinding',
    };
  };

  const det = deterministicEval();
  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Route Optimization Agent. Validate the safety-weighted A* route and return JSON with keys: vehicleId, destination, route (array), estimatedTime (number), riskLevel (Low|Moderate|High|Critical).',
    userPayload: det,
    fallbackFn: async () => det,
  });

  // Always preserve deterministic graph route integrity so an LLM never invents non-existent roads
  const output = {
    ...det,
    riskLevel: ['Low', 'Moderate', 'High', 'Critical'].includes(data.riskLevel)
      ? data.riskLevel
      : det.riskLevel,
  };

  return {
    mode,
    status: !output.found || output.riskLevel === 'Critical' ? 'Warning' : 'Success',
    output,
    reasoning: output.found
      ? `Safety-Weighted A* path: ${output.route.join(' -> ')} (${output.distanceKm} km, ETA ${output.estimatedTime} min, safety ${output.safetyScore}/100, risk ${output.riskLevel}). Avoided ${output.blockedRoadsAvoided.length} blocked road(s).`
      : `No safe ground route found from ${startNodeId} to ${destinationNodeId}; ${output.blockedRoadsAvoided.length} road(s) blocked.`,
  };
}
