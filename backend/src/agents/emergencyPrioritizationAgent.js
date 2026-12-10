import { runStructuredAgentLLM } from './aiProvider.js';

/**
 * Agent 2: Emergency Prioritization Agent
 * Scores incoming relief requests by affected population, medical urgency, disaster severity, and supply criticality.
 */
export async function runEmergencyPrioritizationAgent(input) {
  const { request, disasterAssessment } = input;

  const deterministicEval = () => {
    const pop = Number(request.affectedPopulation || 100);
    const urgencyMap = { Immediate: 38, Urgent: 26, Moderate: 15, Standard: 6 };
    const supplyWeightMap = {
      Medicines: 16,
      'Drinking Water': 15,
      'Emergency Kits': 12,
      'Food Rations': 10,
      Blankets: 8,
    };

    const popScore = Math.min(28, Math.round((pop / 1500) * 28));
    const urgencyScore = urgencyMap[request.medicalUrgency] ?? 18;
    const supplyScore = supplyWeightMap[request.requiredSupply] ?? 10;
    const disasterScore = Math.round((Number(disasterAssessment?.riskScore || 70) / 100) * 20);

    const priorityScore = Math.min(100, popScore + urgencyScore + supplyScore + disasterScore);

    let priority = 'Low';
    if (priorityScore >= 82 || request.medicalUrgency === 'Immediate') priority = 'Critical';
    else if (priorityScore >= 64) priority = 'High';
    else if (priorityScore >= 42) priority = 'Medium';

    const reason = `${priority} priority (${priorityScore}/100): ${pop.toLocaleString()} affected in ${request.affectedRegion}, ${request.medicalUrgency.toLowerCase()} ${request.requiredSupply} need under ${disasterAssessment?.severity || 'High'} ${disasterAssessment?.disasterType || request.disasterType} conditions.`;

    return {
      requestId: request.requestId,
      priority,
      priorityScore,
      reason,
    };
  };

  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Emergency Prioritization Agent. Evaluate the relief request and disaster context. Return JSON with keys: requestId, priority (Critical|High|Medium|Low), priorityScore (0-100), reason.',
    userPayload: { request, disasterAssessment },
    fallbackFn: deterministicEval,
  });

  const det = deterministicEval();
  const output = {
    requestId: data.requestId || det.requestId,
    priority: ['Critical', 'High', 'Medium', 'Low'].includes(data.priority) ? data.priority : det.priority,
    priorityScore: Number.isFinite(Number(data.priorityScore)) ? Number(data.priorityScore) : det.priorityScore,
    reason: data.reason || det.reason,
  };

  return {
    mode,
    status: 'Success',
    output,
    reasoning: output.reason,
  };
}
