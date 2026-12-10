import { runStructuredAgentLLM } from './aiProvider.js';

/**
 * Agent 7: Human Oversight and Evaluation Agent
 * Enforces mandatory non-bypassable safety constraints, flags conflicts/high-risk dispatches,
 * requests human commander approval when thresholds are breached, and creates audit entries.
 */
export async function runHumanOversightAgent(input) {
  const {
    proposedOrder,
    disasterOutput,
    supplyOutput,
    vehicleOutput,
    routeOutput,
  } = input;

  const deterministicEval = () => {
    const reasons = [];
    const safetyConstraintsChecked = [];
    let hardBlock = false;
    let requiresHumanApproval = false;

    // 1. Route must exist and have zero blocked ground segments
    if (!routeOutput?.found || !proposedOrder.route || proposedOrder.route.length < 2) {
      hardBlock = true;
      reasons.push('MANDATORY_CONSTRAINT_FAILED: No safe unobstructed route exists to destination.');
    } else {
      safetyConstraintsChecked.push('ROUTE_CORRIDOR_VERIFIED');
    }

    // 2. Vehicle availability & capacity compliance
    if (!vehicleOutput?.vehicleId || vehicleOutput.capacity < proposedOrder.quantity) {
      hardBlock = true;
      reasons.push('MANDATORY_CONSTRAINT_FAILED: No assigned vehicle satisfies payload capacity.');
    } else {
      safetyConstraintsChecked.push('PAYLOAD_CAPACITY_COMPLIANT');
    }

    // 3. Fuel safety floor (never bypass < 25%, flag < 40%)
    if ((vehicleOutput?.fuelPercent ?? 0) < 25) {
      hardBlock = true;
      reasons.push(`MANDATORY_CONSTRAINT_FAILED: Vehicle fuel (${vehicleOutput?.fuelPercent}%) below 25% minimum.`);
    } else {
      safetyConstraintsChecked.push('FUEL_FLOOR_COMPLIANT');
      if (vehicleOutput.fuelPercent < 40) {
        requiresHumanApproval = true;
        reasons.push(`LOW_FUEL_MARGIN: Vehicle fuel at ${vehicleOutput.fuelPercent}% requires commander verification.`);
      }
    }

    // 4. Supply sufficiency & reserve threshold check
    if (!supplyOutput?.recommendedSupplierId || supplyOutput.availability === 'Unavailable') {
      hardBlock = true;
      reasons.push('MANDATORY_CONSTRAINT_FAILED: Required relief inventory unavailable.');
    } else {
      safetyConstraintsChecked.push('INVENTORY_ALLOCATION_VERIFIED');
      if (supplyOutput.availability === 'Partial' || supplyOutput.reserveWarning) {
        requiresHumanApproval = true;
        reasons.push(
          `STOCK_RESERVE_ALERT: ${supplyOutput.recommendedSupplier} flagged as '${supplyOutput.availability}' for ${supplyOutput.requiredSupply}.`
        );
      }
    }

    // 5. High-risk route or severe hazard corridor check
    if (routeOutput?.riskLevel === 'Critical' || routeOutput?.riskLevel === 'High' || (routeOutput?.safetyScore ?? 100) < 65) {
      requiresHumanApproval = true;
      reasons.push(
        `HIGH_RISK_CORRIDOR: Route risk is ${routeOutput?.riskLevel} (safety score ${routeOutput?.safetyScore}/100).`
      );
    } else {
      safetyConstraintsChecked.push('ROUTE_RISK_ACCEPTABLE');
    }

    if ((disasterOutput?.riskScore ?? 0) >= 90 && (routeOutput?.cautionSegments?.length || 0) > 0) {
      requiresHumanApproval = true;
      reasons.push(
        `ACTIVE_DISASTER_CAUTION: Critical disaster (${disasterOutput.riskScore}/100) overlaps caution road segments.`
      );
    }

    let decision = 'Approved';
    let finalOrderStatus = 'Dispatched';

    if (hardBlock) {
      decision = 'Rejected';
      finalOrderStatus = 'Rejected';
      requiresHumanApproval = true;
    } else if (requiresHumanApproval) {
      decision = 'Flagged';
      finalOrderStatus = 'Pending Approval';
    }

    return {
      decision,
      finalOrderStatus,
      requiresHumanApproval,
      hardBlock,
      safetyConstraintsChecked,
      reasons: reasons.length > 0 ? reasons : ['All mandatory safety, fuel, inventory, and route thresholds satisfied.'],
    };
  };

  const det = deterministicEval();
  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Human Oversight & Evaluation Agent. Review safety constraints and proposed logistics plan. Never override hard safety blocks. Return JSON with key: auditSummary.',
    userPayload: { proposedOrder, deterministicChecks: det },
    fallbackFn: async () => ({
      auditSummary:
        det.decision === 'Approved'
          ? `Oversight cleared order ${proposedOrder.orderId} for autonomous dispatch.`
          : `Oversight ${det.decision.toUpperCase()} order ${proposedOrder.orderId}: ${det.reasons.join(' ')}`,
    }),
  });

  // Never allow LLM output to relax deterministic hardBlock or requiresHumanApproval safety gates
  const output = {
    ...det,
    auditSummary:
      data.auditSummary ||
      `Oversight ${det.decision} (${det.safetyConstraintsChecked.length} mandatory checks passed).`,
  };

  return {
    mode,
    status: det.decision === 'Approved' ? 'Success' : det.decision === 'Flagged' ? 'Flagged' : 'Warning',
    safetyChecksPassed: !det.hardBlock,
    output,
    reasoning: output.auditSummary,
  };
}
