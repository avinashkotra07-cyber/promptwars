import { io } from 'socket.io-client';

const TOKEN_KEY = 'resqflow_token';
const USER_KEY = 'resqflow_user';

export function getStoredAuth() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  let user = null;
  try {
    user = rawUser ? JSON.parse(rawUser) : null;
  } catch {
    user = null;
  }
  return { token, user };
}

export function setStoredAuth(token, user) {
  if (token && user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getOverview: () => apiRequest('/api/dashboard/overview'),
  resetScenario: () => apiRequest('/api/dashboard/reset', { method: 'POST' }),
  login: (email, password) =>
    apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload) =>
    apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createDisaster: (payload) =>
    apiRequest('/api/disasters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createRequest: (payload) =>
    apiRequest('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  orchestrateRequest: (requestId) =>
    apiRequest(`/api/requests/${encodeURIComponent(requestId)}/orchestrate`, {
      method: 'POST',
    }),
  reviewOrder: (orderId, action, notes) =>
    apiRequest(`/api/orders/${encodeURIComponent(orderId)}/oversight`, {
      method: 'POST',
      body: JSON.stringify({ action, notes }),
    }),
  updateRoadEdge: (edgeId, payload) =>
    apiRequest(`/api/network/edges/${encodeURIComponent(edgeId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateVehicle: (vehicleId, payload) =>
    apiRequest(`/api/vehicles/${encodeURIComponent(vehicleId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateInventory: (supplierId, payload) =>
    apiRequest(`/api/suppliers/${encodeURIComponent(supplierId)}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleSimulation: (enabled) =>
    apiRequest('/api/agents/simulation/toggle', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  getMapBriefing: () =>
    apiRequest('/api/agents/map-briefing', {
      method: 'POST',
    }),
};

export function createSocketConnection() {
  return io({
    transports: ['websocket', 'polling'],
  });
}
