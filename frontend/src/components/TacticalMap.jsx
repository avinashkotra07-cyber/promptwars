import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Circle,
  Polyline,
  Marker,
  Popup,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Truck,
  AlertTriangle,
  Warehouse,
  ShieldAlert,
  Navigation,
  Layers,
  Crosshair,
  Sparkles,
  LocateFixed,
  Eye,
  X,
} from 'lucide-react';

const EDGE_COLORS = {
  Clear: '#10b981',
  Caution: '#f59e0b',
  Blocked: '#ef4444',
};

const BASEMAPS = {
  dark: {
    label: 'Dark Tactical',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  osm: {
    label: 'Street Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
  },
  grid: {
    label: 'Offline Grid',
    url: null,
    attribution: 'RESQFLOW Vector Grid',
  },
};

function createNodeIcon(node, showLabels) {
  const isWarehouse = node.type === 'Warehouse';
  const isCamp = node.type === 'Relief Camp' || node.type === 'Medical Hub';
  const color = isWarehouse ? '#06b6d4' : isCamp ? '#f43f5e' : '#94a3b8';
  const shortTag = node.nodeId
    .replace('Warehouse ', 'W-')
    .replace('Checkpoint ', 'CP-')
    .replace('Relief Camp ', 'Camp ');

  return L.divIcon({
    className: 'resqflow-node-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:24px;height:24px;">
        <div style="width:${isCamp || isWarehouse ? 16 : 12}px;height:${
      isCamp || isWarehouse ? 16 : 12
    }px;border-radius:9999px;background:${color};border:2px solid #0f172a;box-shadow:0 0 10px ${color};"></div>
        ${
          showLabels
            ? `<span style="position:absolute;top:22px;left:50%;transform:translateX(-50%);white-space:nowrap;background:rgba(6,11,20,0.88);color:#e2e8f0;padding:1px 5px;border-radius:4px;border:1px solid rgba(51,65,85,0.8);font-size:10px;font-family:monospace;font-weight:600;">${shortTag}</span>`
            : ''
        }
      </div>
    `,
  });
}

function createVehicleIcon(vehicle) {
  const color =
    vehicle.status === 'In Transit'
      ? '#38bdf8'
      : vehicle.status === 'Delayed' || vehicle.status === 'Maintenance'
      ? '#f59e0b'
      : '#22c55e';

  return L.divIcon({
    className: 'resqflow-vehicle-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
        <div style="width:16px;height:16px;border-radius:4px;background:${color};border:2px solid #ffffff;box-shadow:0 0 12px ${color};transform:rotate(45deg);"></div>
        <span style="position:absolute;top:-16px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#0284c7;color:#ffffff;padding:0 4px;border-radius:3px;font-size:9px;font-family:monospace;font-weight:700;">${vehicle.vehicleId}</span>
      </div>
    `,
  });
}

function MapController({ nodes, fitTrigger, pinMode, onMapPinClick }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (fitTrigger > 0 && nodes.length > 0) {
      const bounds = L.latLngBounds(nodes.map((n) => [n.lat, n.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [fitTrigger, nodes, map]);

  useMapEvents({
    click(e) {
      if (pinMode && onMapPinClick) {
        onMapPinClick(e.latlng.lat, e.latlng.lng);
      }
    },
  });

  return null;
}

export function TacticalMap({
  roadNetwork,
  disasters = [],
  vehicles = [],
  orders = [],
  selectedOrder = null,
  onToggleEdgeStatus,
  onDeployDisasterAtCoords,
  onRequestMapBriefing,
  mapBriefing = null,
  briefingLoading = false,
  onClearBriefing,
  canEdit = false,
}) {
  const [basemap, setBasemap] = useState('dark');
  const [fitTrigger, setFitTrigger] = useState(1);
  const [pinMode, setPinMode] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [layers, setLayers] = useState({
    disasters: true,
    roads: true,
    vehicles: true,
    nodes: true,
  });

  const nodes = roadNetwork?.nodes || [];
  const edges = roadNetwork?.edges || [];

  const nodeMap = useMemo(() => {
    const m = new Map();
    for (const n of nodes) m.set(n.nodeId, n);
    return m;
  }, [nodes]);

  const activeOrder = useMemo(
    () =>
      selectedOrder ||
      orders.find((o) =>
        ['Dispatched', 'In Transit', 'Rerouted', 'Pending Approval'].includes(o.status)
      ) ||
      null,
    [selectedOrder, orders]
  );

  const activeRouteSegments = useMemo(() => {
    if (!activeOrder?.route || activeOrder.route.length < 2) return [];
    const coords = [];
    for (const id of activeOrder.route) {
      const node = nodeMap.get(id);
      if (node) coords.push([node.lat, node.lng]);
    }
    return coords;
  }, [activeOrder, nodeMap]);

  const handleEdgeCycle = (edge) => {
    if (!canEdit || !onToggleEdgeStatus || pinMode) return;
    const nextStatus =
      edge.status === 'Clear' ? 'Caution' : edge.status === 'Caution' ? 'Blocked' : 'Clear';
    onToggleEdgeStatus(edge, nextStatus);
  };

  const handlePinDeploy = async (lat, lng) => {
    setPinMode(false);
    if (onDeployDisasterAtCoords) {
      await onDeployDisasterAtCoords(lat, lng);
    }
  };

  const activeBasemap = BASEMAPS[basemap] || BASEMAPS.dark;

  return (
    <div className="space-y-2.5">
      {/* Map Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0D1526] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-slate-400 mr-1">
            <Layers className="w-3.5 h-3.5 text-cyan-400" /> Map:
          </span>
          {Object.entries(BASEMAPS).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => setBasemap(key)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                basemap === key
                  ? 'bg-cyan-600 text-white'
                  : 'bg-[#060B14] text-slate-300 hover:bg-slate-800'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition ${
              showLabels
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700 bg-[#060B14] text-slate-400'
            }`}
          >
            <Eye className="w-3 h-3" /> Labels
          </button>

          <button
            onClick={() => setFitTrigger((c) => c + 1)}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-[#060B14] hover:border-cyan-500 px-2 py-1 text-[11px] text-slate-200 transition"
          >
            <LocateFixed className="w-3 h-3 text-cyan-400" /> Fit Grid
          </button>

          {canEdit && (
            <button
              onClick={() => setPinMode((v) => !v)}
              className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                pinMode
                  ? 'border-rose-500 bg-rose-600 text-white animate-pulse'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              {pinMode ? 'Click Map to Drop Pin...' : 'Pin Disaster'}
            </button>
          )}

          <button
            onClick={onRequestMapBriefing}
            disabled={briefingLoading}
            className="flex items-center gap-1 rounded-md bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold text-white transition"
          >
            <Sparkles className="w-3 h-3" />
            {briefingLoading ? 'Gemini Analyzing...' : 'AI Map Recon'}
          </button>
        </div>
      </div>

      {/* Layer Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          {[
            ['disasters', 'Disaster Zones'],
            ['roads', 'Road Corridors'],
            ['nodes', 'Warehouses & Camps'],
            ['vehicles', 'Live Vehicles'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                className="accent-cyan-500 rounded"
              />
              <span className="text-slate-300">{label}</span>
            </label>
          ))}
        </div>
        {activeOrder && (
          <div className="font-mono text-cyan-300 truncate">
            Active Highlight: {activeOrder.orderId} ({(activeOrder.route || []).join(' → ')})
          </div>
        )}
      </div>

      {/* Map Viewport */}
      <div
        className={`relative h-[520px] w-full overflow-hidden rounded-xl border ${
          pinMode ? 'border-rose-500 ring-2 ring-rose-500/40 cursor-crosshair' : 'border-slate-800'
        } bg-[#070D18]`}
        style={
          basemap === 'grid'
            ? {
                backgroundImage:
                  'linear-gradient(to right, rgba(30,41,59,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,41,59,0.45) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }
            : undefined
        }
      >
        <MapContainer
          center={[13.065, 80.248]}
          zoom={12}
          className="h-full w-full"
          zoomControl={true}
        >
          <MapController
            nodes={nodes}
            fitTrigger={fitTrigger}
            pinMode={pinMode}
            onMapPinClick={handlePinDeploy}
          />

          {activeBasemap.url && (
            <TileLayer key={basemap} attribution={activeBasemap.attribution} url={activeBasemap.url} />
          )}

          {/* Active Disaster Impact Zones */}
          {layers.disasters &&
            disasters
              .filter((d) => d.status === 'Active' && d.location)
              .map((d) => (
                <Circle
                  key={d.eventId}
                  center={[d.location.lat, d.location.lng]}
                  radius={(d.location.radiusKm || 4) * 500}
                  pathOptions={{
                    color: d.severity === 'Critical' ? '#ef4444' : '#f59e0b',
                    fillColor: d.severity === 'Critical' ? '#ef4444' : '#f59e0b',
                    fillOpacity: 0.18,
                    weight: 2,
                    dashArray: '6 4',
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[200px]">
                      <div className="font-bold text-rose-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {d.disasterType} • {d.severity}
                      </div>
                      <div className="text-slate-300">
                        {d.affectedRegion} (Risk {d.riskScore}/100)
                      </div>
                      <div className="text-slate-400">{d.alert}</div>
                      {d.telemetry && (
                        <div className="pt-1 border-t border-slate-700 grid grid-cols-2 gap-1 text-[11px] font-mono">
                          <span>Rain: {d.telemetry.rainfallMmHr} mm/h</span>
                          <span>Wind: {d.telemetry.windSpeedKmh} km/h</span>
                          <span>Water: {d.telemetry.floodWaterLevelM} m</span>
                          <span>Vis: {d.telemetry.visibilityKm} km</span>
                        </div>
                      )}
                    </div>
                  </Popup>
                </Circle>
              ))}

          {/* Road Network Edges */}
          {layers.roads &&
            edges.map((edge) => {
              const fromNode = nodeMap.get(edge.from);
              const toNode = nodeMap.get(edge.to);
              if (!fromNode || !toNode) return null;

              return (
                <Polyline
                  key={edge.edgeId}
                  positions={[
                    [fromNode.lat, fromNode.lng],
                    [toNode.lat, toNode.lng],
                  ]}
                  pathOptions={{
                    color: EDGE_COLORS[edge.status] || '#64748b',
                    weight: edge.status === 'Blocked' ? 4.5 : 3.5,
                    opacity: edge.status === 'Blocked' ? 0.95 : 0.72,
                    dashArray:
                      edge.status === 'Blocked'
                        ? '8 8'
                        : edge.status === 'Caution'
                        ? '5 5'
                        : undefined,
                  }}
                  eventHandlers={{
                    click: () => handleEdgeCycle(edge),
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <div className="font-semibold">
                        {edge.from} ↔ {edge.to}
                      </div>
                      <div>
                        Status: <span className="font-bold">{edge.status}</span> (Risk{' '}
                        {edge.riskScore}/100)
                      </div>
                      {edge.hazardReason && <div className="text-amber-300">{edge.hazardReason}</div>}
                      {canEdit && !pinMode && (
                        <div className="text-[10px] text-cyan-300 mt-0.5">
                          Click road to cycle Clear → Caution → Blocked
                        </div>
                      )}
                    </div>
                  </Tooltip>
                </Polyline>
              );
            })}

          {/* Active Selected/Dispatched AI Safe Route Highlight */}
          {activeRouteSegments.length >= 2 && (
            <Polyline
              positions={activeRouteSegments}
              pathOptions={{
                color: '#22d3ee',
                weight: 6.5,
                opacity: 0.95,
              }}
            />
          )}

          {/* Network Nodes (Warehouses, Checkpoints, Relief Camps) */}
          {layers.nodes &&
            nodes.map((node) => (
              <Marker
                key={node.nodeId}
                position={[node.lat, node.lng]}
                icon={createNodeIcon(node, showLabels)}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      {node.type === 'Warehouse' ? (
                        <Warehouse className="w-3.5 h-3.5 text-cyan-400" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      {node.name}
                    </div>
                    <div className="text-slate-400">
                      {node.type} • {node.region}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {node.lat.toFixed(4)}, {node.lng.toFixed(4)}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {/* Live Fleet Vehicles */}
          {layers.vehicles &&
            vehicles.map((v) => (
              <Marker
                key={v.vehicleId}
                position={[v.position.lat, v.position.lng]}
                icon={createVehicleIcon(v)}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[180px]">
                    <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      {v.vehicleId} ({v.callSign})
                    </div>
                    <div className="text-slate-300">{v.type}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      Status: <span className="text-white">{v.status}</span> | Fuel: {v.fuelPercent}%
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      Capacity: {v.capacity} units
                    </div>
                    {v.destination && (
                      <div className="text-cyan-300 flex items-center gap-1">
                        <Navigation className="w-3 h-3" />
                        To: {v.destination} ({v.routeProgress}%)
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>

        {/* Pin Mode Banner */}
        {pinMode && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[500] rounded-lg border border-rose-500 bg-rose-950/90 px-4 py-1.5 text-xs font-semibold text-rose-200 shadow-xl">
            Click anywhere on the map to inject a Flood Emergency at those coordinates
          </div>
        )}

        {/* Map Tactical Legend Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-lg border border-slate-700/80 bg-[#060B14]/90 px-3 py-2 text-[11px] backdrop-blur-md">
          <span className="flex items-center gap-1.5 text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Warehouse
          </span>
          <span className="flex items-center gap-1.5 text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Relief Camp
          </span>
          <span className="flex items-center gap-1.5 text-slate-200">
            <span className="h-2.5 w-2.5 rotate-45 bg-sky-400 ring-1 ring-white" /> Vehicle
          </span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="h-0.5 w-4 bg-emerald-400" /> Clear
          </span>
          <span className="flex items-center gap-1.5 text-amber-400">
            <span className="h-0.5 w-4 bg-amber-400" /> Caution
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="h-0.5 w-4 border-b-2 border-dashed border-rose-500" /> Blocked
          </span>
          <span className="flex items-center gap-1.5 text-cyan-300">
            <span className="h-1 w-4 bg-cyan-400" /> AI Safe Route
          </span>
        </div>
      </div>

      {/* Gemini AI Map Recon Briefing Card */}
      {mapBriefing && (
        <div className="rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-950/40 to-[#0D1526] p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-indigo-300">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Geospatial Tactical Map Briefing
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                Engine: {mapBriefing.mode}
              </span>
            </div>
            <button onClick={onClearBriefing} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-slate-200">{mapBriefing.briefing?.threatSummary}</p>
          <div className="grid gap-2 sm:grid-cols-2 pt-1">
            <div className="rounded-lg bg-[#060B14]/80 p-2.5 border border-slate-800">
              <div className="font-semibold text-amber-300 mb-1">Corridor Bottlenecks</div>
              {(mapBriefing.briefing?.bottleneckCorridors || []).length === 0 ? (
                <div className="text-emerald-400">No critical bottlenecks reported.</div>
              ) : (
                mapBriefing.briefing.bottleneckCorridors.map((c, idx) => (
                  <div key={idx} className="text-slate-300">• {c}</div>
                ))
              )}
            </div>
            <div className="rounded-lg bg-[#060B14]/80 p-2.5 border border-slate-800 space-y-1">
              <div className="font-semibold text-cyan-300">Recommended Tactical Action</div>
              <div className="text-slate-200">{mapBriefing.briefing?.recommendedAction}</div>
              <div className="text-[11px] font-mono text-emerald-300 pt-1">
                Safe Staging Hub: {mapBriefing.briefing?.safeStagingHub}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
