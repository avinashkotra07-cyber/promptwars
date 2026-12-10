import { AgentExecutionLog } from '../models/AgentExecutionLog.js';

/**
 * Base wrapper for every specialized RESQFLOW agent.
 * Handles execution timing, structured logging, error isolation, and real-time event emission.
 */
export async function executeAgentStep({
  runId,
  agentName,
  agentNumber,
  stepOrder,
  inputPayload,
  handler,
  emitEvent,
  persistLogs = true,
}) {
  const startedAt = Date.now();
  try {
    const result = await handler(inputPayload);
    const durationMs = Math.max(1, Date.now() - startedAt);

    const logEntry = {
      runId,
      agentName,
      agentNumber,
      stepOrder,
      status: result.status || 'Success',
      mode: result.mode || 'deterministic',
      inputPayload,
      outputPayload: result.output,
      reasoning: result.reasoning || '',
      durationMs,
      safetyChecksPassed: result.safetyChecksPassed !== false,
      errorMessage: null,
      timestamp: new Date().toISOString(),
    };

    if (persistLogs) {
      await AgentExecutionLog.create(logEntry);
    }
    if (emitEvent) {
      emitEvent('agent:step', logEntry);
    }

    return logEntry;
  } catch (err) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const errorLog = {
      runId,
      agentName,
      agentNumber,
      stepOrder,
      status: 'Error',
      mode: 'deterministic',
      inputPayload,
      outputPayload: { error: err.message },
      reasoning: `Agent encountered an exception: ${err.message}`,
      durationMs,
      safetyChecksPassed: false,
      errorMessage: err.message,
      timestamp: new Date().toISOString(),
    };

    if (persistLogs) {
      await AgentExecutionLog.create(errorLog).catch(() => {});
    }
    if (emitEvent) {
      emitEvent('agent:step', errorLog);
    }
    throw err;
  }
}
