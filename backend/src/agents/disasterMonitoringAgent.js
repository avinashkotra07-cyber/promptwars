import { runStructuredAgentLLM } from './aiProvider.js';

/**
 * Agent 1: Disaster Monitoring Agent
 * Evaluates weather & hazard telemetry to detect emergencies, classify severity, and compute risk scores.
 */
export async function runDisasterMonitoringAgent(input) {
  const { disasterType = 'Flood', affectedRegion = 'Region A', telemetry = {}, activeEvent = null } = input;

  const deterministicEval = () => {
    const rainfall = Number(telemetry.rainfallMmHr ?? activeEvent?.telemetry?.rainfallMmHr ?? 0);
    const wind = Number(telemetry.windSpeedKmh ?? activeEvent?.telemetry?.windSpeedKmh ?? 0);
    const water = Number(telemetry.floodWaterLevelM ?? activeEvent?.telemetry?.floodWaterLevelM ?? 0);
    const seismic = Number(telemetry.seismicMagnitude ?? activeEvent?.telemetry?.seismicMagnitude ?? 0);
    const visibility = Number(telemetry.visibilityKm ?? activeEvent?.telemetry?.visibilityKm ?? 10);

    let score = activeEvent?.riskScore ?? 35;

    if (disasterType === 'Flood' || rainfall > 0 || water > 0) {
      score = Math.max(score, Math.min(100, Math.round(rainfall * 0.45 + water * 18 + wind * 0.2)));
    }
    if (disasterType === 'Cyclone' || wind > 70) {
      score = Math.max(score, Math.min(100, Math.round(wind * 0.65 + rainfall * 0.25)));
    }
    if (disasterType === 'Earthquake' || seismic > 0) {
      score = Math.max(score, Math.min(100, Math.round(seismic * 13.5)));
    }
    if (disasterType === 'Wildfire') {
      const temp = Number(telemetry.temperatureC ?? activeEvent?.telemetry?.temperatureC ?? 38);
      score = Math.max(score, Math.min(100, Math.round(temp * 1.3 + wind * 0.5 + (10 - visibility) * 2)));
    }
    if (disasterType === 'Transport Disruption') {
      score = Math.max(score, 68);
    }

    score = Math.max(15, Math.min(100, score));

    let severity = 'Low';
    let alert = 'Routine monitoring active';
    if (score >= 85) {
      severity = 'Critical';
      alert = 'Immediate relief required';
    } else if (score >= 65) {
      severity = 'High';
      alert = 'Urgent emergency mobilization recommended';
    } else if (score >= 40) {
      severity = 'Medium';
      alert = 'Elevated hazard watch — pre-position supplies';
    }

    return {
      disasterType,
      affectedRegion,
      severity,
      riskScore: score,
      alert,
      telemetryAnalyzed: { rainfall, wind, water, seismic, visibility },
    };
  };

  const { mode, data } = await runStructuredAgentLLM({
    systemPrompt:
      'You are the RESQFLOW Disaster Monitoring Agent. Analyze telemetry and return JSON with keys: disasterType, affectedRegion, severity (Critical|High|Medium|Low), riskScore (0-100 integer), alert (short string).',
    userPayload: { disasterType, affectedRegion, telemetry, activeEvent },
    fallbackFn: deterministicEval,
  });

  const det = deterministicEval();
  const output = {
    disasterType: data.disasterType || det.disasterType,
    affectedRegion: data.affectedRegion || det.affectedRegion,
    severity: ['Critical', 'High', 'Medium', 'Low'].includes(data.severity) ? data.severity : det.severity,
    riskScore: Number.isFinite(Number(data.riskScore)) ? Math.min(100, Math.max(0, Number(data.riskScore))) : det.riskScore,
    alert: data.alert || det.alert,
  };

  return {
    mode,
    status: output.severity === 'Critical' ? 'Warning' : 'Success',
    output,
    reasoning: `Evaluated ${output.disasterType} telemetry in ${output.affectedRegion}: riskScore=${output.riskScore}/100 (${output.severity}).`,
  };
}
