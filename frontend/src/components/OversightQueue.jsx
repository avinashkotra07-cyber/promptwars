import React, { useState } from 'react';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  Truck,
  Play,
  MapPin,
  Clock,
  FileCheck,
} from 'lucide-react';

const PRIORITY_BADGE = {
  Critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  High: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Medium: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  Low: 'bg-slate-700/40 text-slate-300 border-slate-600',
};

const ORDER_STATUS_BADGE = {
  'Pending Approval': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Dispatched: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  'In Transit': 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  Rerouted: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  Delivered: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  Rejected: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export function OversightQueue({
  orders = [],
  requests = [],
  onReviewOrder,
  onOrchestrate,
  onSelectOrder,
  canEdit = false,
}) {
  const [notesMap, setNotesMap] = useState({});
  const [busyId, setBusyId] = useState(null);

  const pendingApprovals = orders.filter((o) => o.status === 'Pending Approval');

  const handleReview = async (orderId, action) => {
    setBusyId(orderId);
    try {
      await onReviewOrder(orderId, action, notesMap[orderId] || '');
    } finally {
      setBusyId(null);
    }
  };

  const handleOrchestrate = async (requestId) => {
    setBusyId(requestId);
    try {
      await onOrchestrate(requestId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Human Oversight Flagged Decisions */}
      <section className="rounded-xl border border-amber-500/30 bg-[#0D1526] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Human Oversight &amp; Evaluation Gate (Agent 7)
              </h2>
              <p className="text-xs text-slate-400">
                High-risk corridors, reserve alerts, and safety-flagged dispatches require commander sign-off.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-semibold text-amber-300">
            {pendingApprovals.length} Awaiting Review
          </span>
        </div>

        {pendingApprovals.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#060B14] p-6 text-center text-sm text-slate-400">
            <FileCheck className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
            All active dispatches satisfy mandatory safety constraints. Zero items pending human approval.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {pendingApprovals.map((order) => (
              <div
                key={order.orderId}
                className="rounded-xl border border-amber-500/40 bg-[#060B14] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-cyan-400">{order.orderId}</span>
                      <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        Risk: {order.riskLevel} (Safety {order.safetyScore}/100)
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-1">
                      {order.quantity} {order.requiredSupply} • {order.supplier} → {order.destination}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-slate-400">{order.vehicle}</span>
                </div>

                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-200 space-y-1">
                  <div className="font-semibold text-rose-300">Agent 7 Oversight Flags:</div>
                  {(order.oversight?.reasons || []).map((r, i) => (
                    <div key={i}>• {r}</div>
                  ))}
                </div>

                <div className="text-xs font-mono text-slate-400">
                  Route: <span className="text-cyan-300">{(order.route || []).join(' → ')}</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Commander verification notes..."
                    value={notesMap[order.orderId] || ''}
                    onChange={(e) => setNotesMap((m) => ({ ...m, [order.orderId]: e.target.value }))}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#0D1526] px-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    disabled={!canEdit || busyId === order.orderId}
                    onClick={() => handleReview(order.orderId, 'approve')}
                    className="flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    disabled={!canEdit || busyId === order.orderId}
                    onClick={() => handleReview(order.orderId, 'reject')}
                    className="flex items-center justify-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Relief Requests Triage Queue */}
      <section className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <h3 className="text-base font-bold text-white mb-3">
          Emergency Relief Requests Queue (Agent 3 Prioritization)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 uppercase font-mono text-[11px]">
              <tr>
                <th className="py-2.5 pr-3">Request ID</th>
                <th className="py-2.5 pr-3">Camp / Region</th>
                <th className="py-2.5 pr-3">Supply &amp; Qty</th>
                <th className="py-2.5 pr-3">Pop. / Urgency</th>
                <th className="py-2.5 pr-3">Priority</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Swarm Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {requests.map((req) => (
                <tr key={req.requestId} className="hover:bg-slate-900/40">
                  <td className="py-3 pr-3 font-mono font-semibold text-cyan-400">{req.requestId}</td>
                  <td className="py-3 pr-3">
                    <div className="font-medium text-white">{req.campName}</div>
                    <div className="text-[11px] text-slate-400">{req.affectedRegion} • {req.disasterType}</div>
                  </td>
                  <td className="py-3 pr-3 text-slate-200">
                    {req.requestedQuantity} <span className="text-slate-400">{req.requiredSupply}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="text-slate-200">{req.affectedPopulation?.toLocaleString()} people</div>
                    <div className="text-[11px] text-amber-300">{req.medicalUrgency}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        PRIORITY_BADGE[req.priority] || PRIORITY_BADGE.Medium
                      }`}
                    >
                      {req.priority} ({req.priorityScore})
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono text-slate-300">{req.status}</td>
                  <td className="py-3 text-right">
                    {req.status === 'Pending' ? (
                      <button
                        disabled={!canEdit || busyId === req.requestId}
                        onClick={() => handleOrchestrate(req.requestId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition"
                      >
                        <Play className="w-3 h-3" />
                        {busyId === req.requestId ? 'Running...' : 'Run Swarm'}
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">Processed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Relief Orders Fulfillment Ledger */}
      <section className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <h3 className="text-base font-bold text-white mb-3">
          Coordinated Relief Orders &amp; Route Audit Ledger
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 uppercase font-mono text-[11px]">
              <tr>
                <th className="py-2.5 pr-3">Order ID</th>
                <th className="py-2.5 pr-3">Supplier → Destination</th>
                <th className="py-2.5 pr-3">Vehicle</th>
                <th className="py-2.5 pr-3">Safe Route</th>
                <th className="py-2.5 pr-3">ETA / Safety</th>
                <th className="py-2.5 pr-3">Oversight</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {orders.map((ord) => (
                <tr
                  key={ord.orderId}
                  onClick={() => onSelectOrder?.(ord)}
                  className="cursor-pointer hover:bg-slate-900/50"
                >
                  <td className="py-3 pr-3 font-mono font-semibold text-cyan-300">
                    <div>{ord.orderId}</div>
                    <div className="text-[10px] text-slate-500">{ord.requestId}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="text-white font-medium">
                      {ord.supplier} → {ord.destination}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {ord.quantity} {ord.requiredSupply}
                    </div>
                  </td>
                  <td className="py-3 pr-3 font-mono text-slate-200">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-cyan-400" />
                      {ord.vehicle}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono text-[11px] text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      {(ord.route || []).join(' → ')}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono">
                    <div className="flex items-center gap-1 text-slate-200">
                      <Clock className="w-3 h-3 text-slate-400" /> {ord.estimatedTime} min
                    </div>
                    <div className="text-[11px] text-emerald-400">
                      Safety {ord.safetyScore}/100 ({ord.riskLevel})
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-[11px]">
                    <div className="font-semibold text-slate-200">{ord.oversight?.decision}</div>
                    {ord.oversight?.approvedBy && (
                      <div className="text-slate-400 truncate max-w-[160px]">{ord.oversight.approvedBy}</div>
                    )}
                  </td>
                  <td className="py-3">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        ORDER_STATUS_BADGE[ord.status] || ORDER_STATUS_BADGE.Dispatched
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
