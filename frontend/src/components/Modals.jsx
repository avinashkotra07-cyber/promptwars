import React, { useState } from 'react';
import { X, Shield, AlertTriangle, PackagePlus, Lock } from 'lucide-react';

export function AuthModal({ isOpen, onClose, onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('commander@resqflow.ai');
  const [password, setPassword] = useState('resqflow123');
  const [role, setRole] = useState('commander');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(email, password);
      } else {
        await onRegister({ name, email, password, role });
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0D1526] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-cyan-400">
            <Lock className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">
              {mode === 'login' ? 'Command Center Sign In' : 'Register Responder Account'}
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-200">
          <div className="font-semibold mb-1">Demo Commander Credentials:</div>
          <div>Email: <code className="text-white">commander@resqflow.ai</code></div>
          <div>Password: <code className="text-white">resqflow123</code></div>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Amina Patel"
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="commander">Commander (Full Oversight &amp; Dispatch)</option>
                <option value="operator">Logistics Operator</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition"
          >
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In to RESQFLOW' : 'Create Account'}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-400">
          {mode === 'login' ? (
            <button onClick={() => setMode('register')} className="text-cyan-400 hover:underline">
              Need an operator account? Register
            </button>
          ) : (
            <button onClick={() => setMode('login')} className="text-cyan-400 hover:underline">
              Already have credentials? Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function SimulateDisasterModal({ isOpen, onClose, onSubmit, nodes = [] }) {
  const reliefNodes = nodes.filter((n) => n.type === 'Relief Camp' || n.type === 'Medical Hub');
  const [disasterType, setDisasterType] = useState('Cyclone');
  const [destinationNodeId, setDestinationNodeId] = useState('Relief Camp B');
  const [rainfallMmHr, setRainfallMmHr] = useState(125);
  const [windSpeedKmh, setWindSpeedKmh] = useState(118);
  const [floodWaterLevelM, setFloodWaterLevelM] = useState(2.2);
  const [requiredSupply, setRequiredSupply] = useState('Emergency Kits');
  const [requestedQuantity, setRequestedQuantity] = useState(450);
  const [affectedPopulation, setAffectedPopulation] = useState(1350);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const selectedNode = reliefNodes.find((n) => n.nodeId === destinationNodeId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        disasterType,
        affectedRegion: selectedNode?.region || 'Region B',
        destinationNodeId,
        telemetry: {
          rainfallMmHr: Number(rainfallMmHr),
          windSpeedKmh: Number(windSpeedKmh),
          floodWaterLevelM: Number(floodWaterLevelM),
        },
        autoCreateRequest: true,
        requiredSupply,
        requestedQuantity: Number(requestedQuantity),
        affectedPopulation: Number(affectedPopulation),
        medicalUrgency: 'Immediate',
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-amber-500/40 bg-[#0D1526] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">Simulate Disaster &amp; Trigger 7-Agent Swarm</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Disaster Type</label>
              <select
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              >
                <option value="Flood">Flood</option>
                <option value="Cyclone">Cyclone</option>
                <option value="Earthquake">Earthquake</option>
                <option value="Wildfire">Wildfire</option>
                <option value="Transport Disruption">Transport Disruption</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Relief Camp</label>
              <select
                value={destinationNodeId}
                onChange={(e) => setDestinationNodeId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              >
                {reliefNodes.map((n) => (
                  <option key={n.nodeId} value={n.nodeId}>
                    {n.nodeId} ({n.region})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Rainfall (mm/hr)</label>
              <input
                type="number"
                value={rainfallMmHr}
                onChange={(e) => setRainfallMmHr(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Wind (km/h)</label>
              <input
                type="number"
                value={windSpeedKmh}
                onChange={(e) => setWindSpeedKmh(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Flood Depth (m)</label>
              <input
                type="number"
                step="0.1"
                value={floodWaterLevelM}
                onChange={(e) => setFloodWaterLevelM(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Supply Needed</label>
              <select
                value={requiredSupply}
                onChange={(e) => setRequiredSupply(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              >
                <option value="Drinking Water">Drinking Water</option>
                <option value="Food Rations">Food Rations</option>
                <option value="Medicines">Medicines</option>
                <option value="Blankets">Blankets</option>
                <option value="Emergency Kits">Emergency Kits</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Quantity</label>
              <input
                type="number"
                value={requestedQuantity}
                onChange={(e) => setRequestedQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Affected Pop.</label>
              <input
                type="number"
                value={affectedPopulation}
                onChange={(e) => setAffectedPopulation(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 py-2.5 font-semibold text-white transition"
          >
            {loading ? 'Swarm Orchestrating...' : 'Inject Disaster Telemetry & Launch Swarm'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function NewRequestModal({ isOpen, onClose, onSubmit, nodes = [] }) {
  const reliefNodes = nodes.filter((n) => n.type === 'Relief Camp' || n.type === 'Medical Hub');
  const [destinationNodeId, setDestinationNodeId] = useState('Relief Camp A');
  const [requiredSupply, setRequiredSupply] = useState('Medicines');
  const [requestedQuantity, setRequestedQuantity] = useState(350);
  const [affectedPopulation, setAffectedPopulation] = useState(900);
  const [medicalUrgency, setMedicalUrgency] = useState('Immediate');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const selectedNode = reliefNodes.find((n) => n.nodeId === destinationNodeId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        destinationNodeId,
        campName: destinationNodeId,
        affectedRegion: selectedNode?.region || 'Region A',
        requiredSupply,
        requestedQuantity: Number(requestedQuantity),
        affectedPopulation: Number(affectedPopulation),
        medicalUrgency,
        autoOrchestrate: true,
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-cyan-500/40 bg-[#0D1526] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-cyan-400">
            <PackagePlus className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">Submit Emergency Relief Request</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Destination Camp / Hub</label>
            <select
              value={destinationNodeId}
              onChange={(e) => setDestinationNodeId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
            >
              {reliefNodes.map((n) => (
                <option key={n.nodeId} value={n.nodeId}>
                  {n.nodeId} ({n.region})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Required Supply</label>
              <select
                value={requiredSupply}
                onChange={(e) => setRequiredSupply(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              >
                <option value="Drinking Water">Drinking Water</option>
                <option value="Food Rations">Food Rations</option>
                <option value="Medicines">Medicines</option>
                <option value="Blankets">Blankets</option>
                <option value="Emergency Kits">Emergency Kits</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Quantity</label>
              <input
                type="number"
                min="10"
                max="3000"
                value={requestedQuantity}
                onChange={(e) => setRequestedQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Affected Population</label>
              <input
                type="number"
                min="10"
                value={affectedPopulation}
                onChange={(e) => setAffectedPopulation(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Medical Urgency</label>
              <select
                value={medicalUrgency}
                onChange={(e) => setMedicalUrgency(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060B14] px-3 py-2 text-white"
              >
                <option value="Immediate">Immediate</option>
                <option value="Urgent">Urgent</option>
                <option value="Moderate">Moderate</option>
                <option value="Standard">Standard</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 py-2.5 font-semibold text-white transition flex items-center justify-center gap-2"
          >
            <Shield className="w-4 h-4" />
            {loading ? 'Dispatching Swarm...' : 'Submit & Execute 7-Agent Swarm'}
          </button>
        </form>
      </div>
    </div>
  );
}
