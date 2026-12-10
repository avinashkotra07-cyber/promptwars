import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart3, Terminal } from 'lucide-react';

const PIE_COLORS = ['#f43f5e', '#f59e0b', '#06b6d4', '#64748b'];

export function AnalyticsPanel({ suppliers = [], requests = [], logs = [] }) {
  const [agentFilter, setAgentFilter] = useState('ALL');

  const inventoryChartData = useMemo(() => {
    const categories = ['Drinking Water', 'Food Rations', 'Medicines', 'Blankets', 'Emergency Kits'];
    return categories.map((cat) => {
      const row = { category: cat.replace('Drinking ', '').replace(' Rations', '') };
      for (const s of suppliers) {
        const item = s.inventory.find((i) => i.supplyType === cat);
        row[s.name] = item ? item.quantity : 0;
      }
      return row;
    });
  }, [suppliers]);

  const priorityData = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    for (const r of requests) {
      counts[r.priority] = (counts[r.priority] || 0) + 1;
    }
    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [requests]);

  const agentLatencyData = useMemo(() => {
    const map = new Map();
    for (const l of logs) {
      const shortName = l.agentName.replace(' Agent', '').replace(' and Evaluation', '');
      if (!map.has(shortName)) map.set(shortName, { name: shortName, totalMs: 0, runs: 0 });
      const entry = map.get(shortName);
      entry.totalMs += l.durationMs || 1;
      entry.runs += 1;
    }
    return Array.from(map.values()).map((e) => ({
      name: e.name,
      avgMs: Math.round(e.totalMs / e.runs),
      runs: e.runs,
    }));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (agentFilter === 'ALL') return logs;
    return logs.filter((l) => l.agentName === agentFilter);
  }, [logs, agentFilter]);

  const agentNames = Array.from(new Set(logs.map((l) => l.agentName)));

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Supply Inventory Chart */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#0D1526] p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Regional Supplier Inventory Distribution</h3>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060B14',
                    borderColor: '#1e293b',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Supplier A" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Supplier B" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Supplier C" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
          <h3 className="text-sm font-bold text-white mb-4">Relief Request Priority Mix</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priorityData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {priorityData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060B14',
                    borderColor: '#1e293b',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Agent Latency Chart */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <h3 className="text-sm font-bold text-white mb-4">
          Multi-Agent Execution Latency &amp; Throughput (ms)
        </h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={agentLatencyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#060B14',
                  borderColor: '#1e293b',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="avgMs" name="Avg Latency (ms)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Immutable Agent Audit Log */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Immutable Agent Decision Audit Trail</h3>
          </div>
          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#060B14] px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">All 7 Agents ({logs.length})</option>
            {agentNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredLogs.map((log, i) => (
            <div
              key={`${log.runId}-${log.stepOrder}-${i}`}
              className="rounded-lg border border-slate-800 bg-[#060B14] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-cyan-400">{log.runId}</span>
                  <span className="font-semibold text-white">{log.agentName}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {log.mode} • {log.durationMs}ms
                  </span>
                </div>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    log.status === 'Success'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : log.status === 'Flagged'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {log.status}
                </span>
              </div>
              <p className="text-slate-300">{log.reasoning}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
