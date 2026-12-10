import React, { useCallback, useEffect, useState } from 'react';
import {
  Radar,
  ShieldAlert,
  Truck,
  Activity,
  BarChart3,
  AlertTriangle,
  PackagePlus,
  RotateCcw,
  Pause,
  Play,
  LogIn,
  LogOut,
  Cpu,
  Radio,
  CheckCircle2,
  Map as MapIcon,
} from 'lucide-react';
import { api, createSocketConnection, getStoredAuth, setStoredAuth } from './api/client';
import { TacticalMap } from './components/TacticalMap';
import { SwarmPipelinePanel } from './components/SwarmPipelinePanel';
import { OversightQueue } from './components/OversightQueue';
import { LogisticsGridPanel } from './components/LogisticsGridPanel';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { AuthModal, SimulateDisasterModal, NewRequestModal } from './components/Modals';

const TABS = [
  { id: 'command', label: 'Command Map & Swarm', icon: MapIcon },
  { id: 'oversight', label: 'Oversight & Orders', icon: ShieldAlert },
  { id: 'grid', label: 'Fleet, Stock & Roads', icon: Truck },
  { id: 'analytics', label: 'Analytics & Audit Log', icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('command');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [auth, setAuth] = useState(() => getStoredAuth());
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showDisasterModal, setShowDisasterModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeRunId, setActiveRunId] = useState(null);
  const [mapBriefing, setMapBriefing] = useState(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  const notify = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3800 ? null : prev));
    }, 4000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const overview = await api.getOverview();
      setData(overview);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
    const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    let socket = null;
    let pollTimer = null;

    if (isLocalHost) {
      socket = createSocketConnection();
      const onRefreshEvent = () => refreshData();
      socket.on('telemetry:tick', onRefreshEvent);
      socket.on('network:updated', onRefreshEvent);
      socket.on('order:updated', onRefreshEvent);
      socket.on('disaster:created', onRefreshEvent);
      socket.on('request:created', onRefreshEvent);
      socket.on('supplier:updated', onRefreshEvent);
      socket.on('vehicle:updated', onRefreshEvent);
      socket.on('system:reset', onRefreshEvent);
      socket.on('simulation:toggled', onRefreshEvent);

      socket.on('swarm:run_completed', (summary) => {
        if (summary?.runId) setActiveRunId(summary.runId);
        if (summary?.order) setSelectedOrder(summary.order);
        notify(
          `Swarm ${summary.runId}: ${summary.order?.orderId} → ${summary.order?.status}`,
          summary.order?.status === 'Pending Approval' ? 'warn' : 'success'
        );
        refreshData();
      });
    } else {
      // Serverless deployments (e.g. Vercel) use periodic polling instead of persistent WebSockets
      pollTimer = setInterval(refreshData, 6000);
    }

    return () => {
      if (socket) socket.disconnect();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [refreshData, notify]);

  const canEdit = Boolean(auth?.token && ['commander', 'operator'].includes(auth?.user?.role));

  const handleLogin = async (email, password) => {
    const res = await api.login(email, password);
    setStoredAuth(res.token, res.user);
    setAuth({ token: res.token, user: res.user });
    notify(`Signed in as ${res.user.name} (${res.user.role})`, 'success');
  };

  const handleRegister = async (payload) => {
    const res = await api.register(payload);
    setStoredAuth(res.token, res.user);
    setAuth({ token: res.token, user: res.user });
    notify(`Account created: ${res.user.name}`, 'success');
  };

  const handleLogout = () => {
    setStoredAuth(null, null);
    setAuth({ token: null, user: null });
    notify('Signed out of Command Center');
  };

  const handleQuickDemoSignIn = async () => {
    try {
      await handleLogin('commander@resqflow.ai', 'resqflow123');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleToggleEdgeStatus = async (edge, nextStatus) => {
    try {
      const res = await api.updateRoadEdge(edge.edgeId, {
        status: nextStatus,
        hazardReason:
          nextStatus === 'Blocked'
            ? 'Flood surge / obstruction reported'
            : nextStatus === 'Caution'
            ? 'High water & reduced visibility'
            : '',
      });
      const rerouted = res.rerouteResult?.affectedOrders?.length || 0;
      notify(
        rerouted > 0
          ? `Road ${edge.from}↔${edge.to} marked ${nextStatus}. Autonomously rerouted ${rerouted} active order(s)!`
          : `Road ${edge.from}↔${edge.to} updated to ${nextStatus}`,
        rerouted > 0 ? 'warn' : 'info'
      );
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleOrchestrateRequest = async (requestId) => {
    try {
      const res = await api.orchestrateRequest(requestId);
      if (res.runId) setActiveRunId(res.runId);
      if (res.order) setSelectedOrder(res.order);
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateDisaster = async (payload) => {
    try {
      const res = await api.createDisaster(payload);
      if (res.orchestration?.runId) setActiveRunId(res.orchestration.runId);
      notify(`Disaster alert registered (${res.assessment.severity}) & swarm dispatched!`, 'warn');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateRequest = async (payload) => {
    try {
      const res = await api.createRequest(payload);
      if (res.orchestration?.runId) setActiveRunId(res.orchestration.runId);
      notify(`Request ${res.request.requestId} orchestrated by 7-agent swarm!`, 'success');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleReviewOrder = async (orderId, action, notes) => {
    try {
      await api.reviewOrder(orderId, action, notes);
      notify(`Order ${orderId} ${action}d by human commander.`, action === 'approve' ? 'success' : 'warn');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateVehicle = async (vehicleId, payload) => {
    try {
      await api.updateVehicle(vehicleId, payload);
      notify(`Vehicle ${vehicleId} telemetry updated.`, 'info');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateInventory = async (supplierId, payload) => {
    try {
      await api.updateInventory(supplierId, payload);
      notify(`Updated ${payload.supplyType} stock at ${supplierId}.`, 'info');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleToggleSimulation = async () => {
    try {
      const next = !data?.system?.simulationRunning;
      await api.toggleSimulation(next);
      notify(next ? 'Real-time telemetry loop resumed' : 'Real-time telemetry loop paused');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleReset = async () => {
    try {
      await api.resetScenario();
      setSelectedOrder(null);
      setActiveRunId(null);
      setMapBriefing(null);
      notify('Tactical scenario reset to baseline.', 'info');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeployDisasterAtCoords = async (lat, lng) => {
    try {
      const res = await api.createDisaster({
        disasterType: 'Flood',
        lat,
        lng,
        telemetry: { rainfallMmHr: 112, windSpeedKmh: 76, floodWaterLevelM: 2.1 },
        autoCreateRequest: true,
        requiredSupply: 'Emergency Kits',
        requestedQuantity: 400,
        affectedPopulation: 950,
        medicalUrgency: 'Urgent',
      });
      if (res.orchestration?.runId) setActiveRunId(res.orchestration.runId);
      notify(`Pinned Flood Emergency at (${lat.toFixed(3)}, ${lng.toFixed(3)}) — 7-Agent Swarm dispatched!`, 'warn');
      refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRequestMapBriefing = async () => {
    setBriefingLoading(true);
    try {
      const res = await api.getMapBriefing();
      setMapBriefing(res);
      notify(`AI Map Recon completed (${res.mode})`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBriefingLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#060B14] text-cyan-400">
        <div className="flex flex-col items-center gap-3">
          <Radar className="w-10 h-10 animate-spin" />
          <p className="font-mono text-sm">Initializing RESQFLOW Multi-Agent Swarm...</p>
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const system = data?.system || {};

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[2500] flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-md ${
            toast.tone === 'error'
              ? 'border-rose-500/50 bg-rose-950/90 text-rose-200'
              : toast.tone === 'warn'
              ? 'border-amber-500/50 bg-amber-950/90 text-amber-200'
              : toast.tone === 'success'
              ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
              : 'border-cyan-500/50 bg-slate-900/95 text-cyan-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Tactical Header */}
      <header className="sticky top-0 z-[1000] border-b border-slate-800 bg-[#060B14]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
              <Radar className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">RESQFLOW</h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <Radio className="w-2.5 h-2.5 animate-pulse" /> SWARM ONLINE
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                  <Cpu className="w-2.5 h-2.5" /> AI: {system.aiProvider || 'deterministic'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Autonomous Emergency Response &amp; Supply Chain Logistics Swarm
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <button
                  onClick={() => setShowDisasterModal(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 transition"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Simulate Disaster
                </button>
                <button
                  onClick={() => setShowRequestModal(true)}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white transition"
                >
                  <PackagePlus className="w-3.5 h-3.5" /> New Relief Request
                </button>
                <button
                  onClick={handleToggleSimulation}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0D1526] hover:border-slate-600 px-2.5 py-1.5 text-xs text-slate-200 transition"
                >
                  {system.simulationRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-400" /> Live Sim
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-400" /> Paused
                    </>
                  )}
                </button>
                <button
                  onClick={handleReset}
                  title="Reset Scenario"
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0D1526] hover:border-slate-600 px-2.5 py-1.5 text-xs text-slate-300 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </>
            )}

            {auth?.user ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0D1526] px-3 py-1.5 text-xs">
                <div className="text-right">
                  <div className="font-semibold text-white">{auth.user.name}</div>
                  <div className="font-mono text-[10px] text-cyan-400 uppercase">
                    {auth.user.role} • {auth.user.badgeId}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="ml-1 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleQuickDemoSignIn}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition"
                >
                  Demo Commander Sign-In
                </button>
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-[1600px] gap-1 overflow-x-auto px-4">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge =
              tab.id === 'oversight' && metrics.pendingApprovals > 0
                ? metrics.pendingApprovals
                : null;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                {badge !== null && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            Backend connection notice: {error}
          </div>
        )}

        {!canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-4 py-2.5 text-xs text-cyan-200">
            <span>
              Viewing live telemetry in read-only mode. Sign in with Commander credentials to trigger disasters, dispatch the 7-agent swarm, or approve high-risk routes.
            </span>
            <button
              onClick={handleQuickDemoSignIn}
              className="rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3 py-1 font-semibold text-white transition"
            >
              One-Click Commander Sign-In
            </button>
          </div>
        )}

        {/* KPI Telemetry Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Disasters</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">{metrics.activeDisasters ?? 0}</span>
              <span className="text-xs text-rose-300">{metrics.blockedRoads ?? 0} blocked roads</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Deliveries</span>
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">{metrics.activeDeliveries ?? 0}</span>
              <span className="text-xs text-emerald-400">
                {metrics.completedDeliveries ?? 0} delivered
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Oversight Approval Queue</span>
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">{metrics.pendingApprovals ?? 0}</span>
              <span className="text-xs text-amber-300">
                {metrics.pendingRequests ?? 0} pending requests
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Fleet Readiness</span>
              <Truck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">{metrics.availableVehicles ?? 0}</span>
              <span className="text-xs text-slate-400">
                of {(data?.vehicles || []).length} units ready
              </span>
            </div>
          </div>
        </div>

        {/* Active Tab View */}
        {activeTab === 'command' && (
          <div className="space-y-5">
            {/* Active Disasters Weather & Telemetry Strip */}
            <div className="grid gap-3 md:grid-cols-2">
              {(data?.disasters || [])
                .filter((d) => d.status === 'Active')
                .slice(0, 4)
                .map((d) => (
                  <div
                    key={d.eventId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-gradient-to-r from-rose-950/30 to-[#0D1526] px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-300">
                          {d.severity} • Risk {d.riskScore}/100
                        </span>
                        <span className="text-sm font-bold text-white">
                          {d.disasterType} — {d.affectedRegion}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{d.alert}</p>
                    </div>
                    <div className="flex gap-3 font-mono text-[11px] text-slate-300">
                      <span>Rain: {d.telemetry?.rainfallMmHr ?? 0}mm/h</span>
                      <span>Wind: {d.telemetry?.windSpeedKmh ?? 0}km/h</span>
                      <span>Water: {d.telemetry?.floodWaterLevelM ?? 0}m</span>
                    </div>
                  </div>
                ))}
            </div>

            {/* Map + 7-Agent Swarm Panel */}
            <div className="grid gap-5 xl:grid-cols-12">
              <div className="xl:col-span-7 space-y-3">
                <TacticalMap
                  roadNetwork={data?.roadNetwork}
                  disasters={data?.disasters}
                  vehicles={data?.vehicles}
                  orders={data?.orders}
                  selectedOrder={selectedOrder}
                  onToggleEdgeStatus={handleToggleEdgeStatus}
                  onDeployDisasterAtCoords={handleDeployDisasterAtCoords}
                  onRequestMapBriefing={handleRequestMapBriefing}
                  mapBriefing={mapBriefing}
                  briefingLoading={briefingLoading}
                  onClearBriefing={() => setMapBriefing(null)}
                  canEdit={canEdit}
                />

                {/* Active Dispatches Quick Bar */}
                <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Active Coordinated Deliveries</span>
                    <span className="text-slate-400">Click an order to highlight its safe route on map</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {(data?.orders || []).slice(0, 6).map((ord) => (
                      <button
                        key={ord.orderId}
                        onClick={() => setSelectedOrder(ord)}
                        className={`shrink-0 rounded-lg border px-3 py-2 text-left text-xs transition ${
                          selectedOrder?.orderId === ord.orderId
                            ? 'border-cyan-400 bg-cyan-500/10'
                            : 'border-slate-800 bg-[#060B14] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono font-bold text-cyan-300">{ord.orderId}</span>
                          <span className="font-mono text-[10px] text-slate-300">{ord.status}</span>
                        </div>
                        <div className="mt-1 text-slate-200 font-medium">
                          {ord.vehicle} → {ord.destination}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          ETA {ord.estimatedTime}m • Safety {ord.safetyScore}/100
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="xl:col-span-5">
                <SwarmPipelinePanel
                  logs={data?.logs}
                  requests={data?.requests}
                  onOrchestrate={handleOrchestrateRequest}
                  canEdit={canEdit}
                  activeRunId={activeRunId}
                  onSelectRunId={setActiveRunId}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'oversight' && (
          <OversightQueue
            orders={data?.orders}
            requests={data?.requests}
            onReviewOrder={handleReviewOrder}
            onOrchestrate={handleOrchestrateRequest}
            onSelectOrder={(ord) => {
              setSelectedOrder(ord);
              setActiveTab('command');
            }}
            canEdit={canEdit}
          />
        )}

        {activeTab === 'grid' && (
          <LogisticsGridPanel
            vehicles={data?.vehicles}
            suppliers={data?.suppliers}
            roadNetwork={data?.roadNetwork}
            onUpdateEdge={handleToggleEdgeStatus}
            onUpdateVehicle={handleUpdateVehicle}
            onUpdateInventory={handleUpdateInventory}
            canEdit={canEdit}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPanel
            suppliers={data?.suppliers}
            requests={data?.requests}
            logs={data?.logs}
          />
        )}
      </main>

      {/* Modals */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
      <SimulateDisasterModal
        isOpen={showDisasterModal}
        onClose={() => setShowDisasterModal(false)}
        onSubmit={handleCreateDisaster}
        nodes={data?.roadNetwork?.nodes || []}
      />
      <NewRequestModal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        onSubmit={handleCreateRequest}
        nodes={data?.roadNetwork?.nodes || []}
      />
    </div>
  );
}
