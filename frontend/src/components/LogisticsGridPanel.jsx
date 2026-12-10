import React from 'react';
import { Truck, Fuel, Package, Route, Ban, CheckCircle2, AlertTriangle, Wrench } from 'lucide-react';

export function LogisticsGridPanel({
  vehicles = [],
  suppliers = [],
  roadNetwork,
  onUpdateEdge,
  onUpdateVehicle,
  onUpdateInventory,
  canEdit = false,
}) {
  const edges = roadNetwork?.edges || [];

  return (
    <div className="space-y-6">
      {/* Fleet Management */}
      <section className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              Vehicle &amp; Fleet Management (Agent 5)
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {vehicles.filter((v) => v.status === 'Available').length} / {vehicles.length} Units Ready
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <div
              key={v.vehicleId}
              className="rounded-xl border border-slate-800 bg-[#060B14] p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-sm font-bold text-cyan-400">
                    {v.vehicleId} • {v.callSign}
                  </div>
                  <div className="text-xs text-slate-400">{v.type}</div>
                </div>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    v.status === 'Available'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : v.status === 'In Transit'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {v.status}
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1 text-slate-400">
                    <Fuel className="w-3.5 h-3.5" /> Fuel Reserve
                  </span>
                  <span className="font-mono font-semibold">{v.fuelPercent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      v.fuelPercent >= 50
                        ? 'bg-emerald-500'
                        : v.fuelPercent >= 25
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${v.fuelPercent}%` }}
                  />
                </div>
                <div className="flex justify-between text-slate-400 pt-1">
                  <span>Capacity: {v.capacity} units</span>
                  <span>Node: {v.currentNodeId}</span>
                </div>
                {v.destination && (
                  <div className="text-cyan-300 font-mono text-[11px]">
                    Active Mission → {v.destination} ({v.routeProgress}%)
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  disabled={!canEdit || v.fuelPercent === 100}
                  onClick={() => onUpdateVehicle(v.vehicleId, { fuelPercent: 100 })}
                  className="flex-1 rounded-lg border border-slate-700 hover:border-cyan-500 disabled:opacity-40 py-1.5 text-[11px] font-semibold text-slate-200 transition"
                >
                  Refuel 100%
                </button>
                <button
                  disabled={!canEdit || v.status === 'In Transit'}
                  onClick={() =>
                    onUpdateVehicle(v.vehicleId, {
                      status: v.status === 'Maintenance' ? 'Available' : 'Maintenance',
                    })
                  }
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 hover:border-amber-500 disabled:opacity-40 px-2.5 py-1.5 text-[11px] text-slate-300 transition"
                >
                  <Wrench className="w-3 h-3" />
                  {v.status === 'Maintenance' ? 'Restore' : 'Maint.'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Supplier Inventory Matrix */}
      <section className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <div className="flex items-center gap-2 mb-4">
          <Package className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base font-bold text-white">
            Regional Supplier Inventories (Agent 2)
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {suppliers.map((sup) => (
            <div
              key={sup.supplierId}
              className="rounded-xl border border-slate-800 bg-[#060B14] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white text-sm">{sup.name}</div>
                  <div className="text-xs text-slate-400">
                    {sup.nodeId} • {sup.region}
                  </div>
                </div>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                  Rel {sup.reliabilityScore}%
                </span>
              </div>

              <div className="space-y-2">
                {sup.inventory.map((item) => {
                  const low = item.quantity <= item.minThreshold;
                  return (
                    <div
                      key={item.supplyType}
                      className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#0D1526]/80 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="text-slate-200 font-medium">{item.supplyType}</div>
                        <div className={`font-mono text-[11px] ${low ? 'text-amber-400' : 'text-slate-400'}`}>
                          {item.quantity.toLocaleString()} {item.unit}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          disabled={!canEdit}
                          onClick={() =>
                            onUpdateInventory(sup.supplierId, {
                              supplyType: item.supplyType,
                              quantity: Math.max(0, item.quantity - 500),
                            })
                          }
                          className="rounded border border-slate-700 hover:border-rose-500 disabled:opacity-40 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                        >
                          -500
                        </button>
                        <button
                          disabled={!canEdit}
                          onClick={() =>
                            onUpdateInventory(sup.supplierId, {
                              supplyType: item.supplyType,
                              quantity: item.quantity + 1000,
                            })
                          }
                          className="rounded border border-slate-700 hover:border-emerald-500 disabled:opacity-40 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                        >
                          +1k
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Road Network Disruption Controls */}
      <section className="rounded-xl border border-slate-800 bg-[#0D1526] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Route className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Road Corridor Status &amp; Autonomous Reroute Testing (Agent 4)
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Blocking an active corridor triggers autonomous swarm rerouting
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {edges.map((edge) => (
            <div
              key={edge.edgeId}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#060B14] p-3 text-xs"
            >
              <div className="min-w-0 pr-2">
                <div className="font-semibold text-white truncate">
                  {edge.from} ↔ {edge.to}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {edge.distanceKm} km • {edge.baseTimeMin}m • Risk {edge.riskScore}
                </div>
                {edge.hazardReason && (
                  <div className="text-[11px] text-amber-400 truncate">{edge.hazardReason}</div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  disabled={!canEdit || edge.status === 'Clear'}
                  onClick={() => onUpdateEdge(edge, 'Clear')}
                  title="Mark Clear"
                  className={`rounded p-1.5 border transition ${
                    edge.status === 'Clear'
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 text-slate-400 hover:text-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
                <button
                  disabled={!canEdit || edge.status === 'Caution'}
                  onClick={() => onUpdateEdge(edge, 'Caution')}
                  title="Mark Caution"
                  className={`rounded p-1.5 border transition ${
                    edge.status === 'Caution'
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 text-slate-400 hover:text-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                </button>
                <button
                  disabled={!canEdit || edge.status === 'Blocked'}
                  onClick={() => onUpdateEdge(edge, 'Blocked')}
                  title="Block Road (Triggers Reroute)"
                  className={`rounded p-1.5 border transition ${
                    edge.status === 'Blocked'
                      ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
                      : 'border-slate-700 text-slate-400 hover:text-rose-300'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
