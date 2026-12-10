import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Play,
  Cpu,
} from 'lucide-react';

const STATUS_STYLE = {
  Success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Warning: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  Flagged: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  Error: 'border-red-500/40 bg-red-500/15 text-red-300',
};

export function SwarmPipelinePanel({
  logs = [],
  requests = [],
  onOrchestrate,
  canEdit = false,
  activeRunId = null,
  onSelectRunId,
}) {
  const [expandedStep, setExpandedStep] = useState(null);
  const [orchestratingId, setOrchestratingId] = useState(null);

  // Group logs by runId, ordered latest first
  const runs = useMemo(() => {
    const map = new Map();
    for (const log of logs) {
      if (!map.has(log.runId)) {
        map.set(log.runId, []);
      }
      map.get(log.runId).push(log);
    }
    const list = [];
    for (const [runId, steps] of map.entries()) {
      const sorted = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
      list.push({
        runId,
        steps: sorted,
        latestTime: sorted[sorted.length - 1]?.createdAt || sorted[sorted.length - 1]?.timestamp,
      });
    }
    return list;
  }, [logs]);

  const currentRun =
    runs.find((r) => r.runId === activeRunId) ||
    runs.find((r) => r.steps.length >= 5) ||
    runs[0] ||
    null;

  const pendingRequests = requests.filter((r) => r.status === 'Pending');

  const handleRunSwarm = async (reqId) => {
    setOrchestratingId(reqId);
    try {
      await onOrchestrate(reqId);
    } finally {
      setOrchestratingId(null);
    }
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#0D1526] p-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">7-Agent Swarm Pipeline</h3>
            <p className="text-[11px] text-slate-400">Structured JSON orchestration trace</p>
          </div>
        </div>

        {runs.length > 0 && (
          <select
            value={currentRun?.runId || ''}
            onChange={(e) => onSelectRunId?.(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#060B14] px-2.5 py-1 text-xs font-mono text-cyan-300 focus:outline-none"
          >
            {runs.slice(0, 10).map((r) => (
              <option key={r.runId} value={r.runId}>
                {r.runId} ({r.steps.length} steps)
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Pending Requests Quick Trigger */}
      {pendingRequests.length > 0 && (
        <div className="my-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              {pendingRequests.length} Pending Relief Request(s)
            </span>
          </div>
          <div className="space-y-1.5">
            {pendingRequests.slice(0, 2).map((req) => (
              <div
                key={req.requestId}
                className="flex items-center justify-between rounded bg-[#060B14]/80 px-2.5 py-1.5 text-xs"
              >
                <div className="truncate pr-2">
                  <span className="font-mono text-cyan-400">{req.requestId}</span>{' '}
                  <span className="text-slate-200">{req.campName}</span>{' '}
                  <span className="text-slate-400">
                    ({req.requestedQuantity} {req.requiredSupply})
                  </span>
                </div>
                <button
                  disabled={!canEdit || orchestratingId === req.requestId}
                  onClick={() => handleRunSwarm(req.requestId)}
                  title={!canEdit ? 'Sign in to dispatch swarm' : 'Execute 7-Agent Swarm'}
                  className="shrink-0 flex items-center gap-1 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 px-2.5 py-1 text-[11px] font-semibold text-white transition"
                >
                  <Play className="w-3 h-3" />
                  {orchestratingId === req.requestId ? 'Running...' : 'Orchestrate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pipeline Steps */}
      <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1 max-h-[380px]">
        {!currentRun ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No orchestration traces recorded yet.
          </div>
        ) : (
          currentRun.steps.map((step, idx) => {
            const key = `${step.runId}-${step.stepOrder}-${idx}`;
            const isOpen = expandedStep === key;
            const badgeClass = STATUS_STYLE[step.status] || STATUS_STYLE.Success;

            return (
              <div
                key={key}
                className="rounded-lg border border-slate-800 bg-[#060B14]/70 transition hover:border-slate-700"
              >
                <button
                  onClick={() => setExpandedStep(isOpen ? null : key)}
                  className="flex w-full items-start justify-between gap-2 p-2.5 text-left"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-cyan-300">
                      {step.stepOrder}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-white truncate">
                          {step.agentName}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                          {step.status}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          <Cpu className="w-2.5 h-2.5" />
                          {step.mode} • {step.durationMs}ms
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300 leading-snug">{step.reasoning}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-slate-500 mt-1">
                    {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-800/80 bg-[#04070E] p-2.5 space-y-2 text-[11px] font-mono">
                    <div>
                      <div className="text-slate-400 mb-1 flex items-center gap-1">
                        {step.safetyChecksPassed ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-400" />
                        )}
                        Structured Output JSON:
                      </div>
                      <pre className="overflow-x-auto rounded bg-slate-950 p-2 text-[10px] text-cyan-200 border border-slate-800/80">
                        {JSON.stringify(step.outputPayload, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <div className="text-slate-500 mb-1 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Input Payload:
                      </div>
                      <pre className="overflow-x-auto rounded bg-slate-950 p-2 text-[10px] text-slate-400 border border-slate-800/80 max-h-32">
                        {JSON.stringify(step.inputPayload, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
