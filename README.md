# RESQFLOW – Autonomous Emergency Response & Supply Chain Logistics Swarm

RESQFLOW is a full-stack, real-time multi-agent emergency response and supply chain coordination platform built with React, Vite, Tailwind CSS, Leaflet, Recharts, Node.js, Express, MongoDB/Mongoose, Socket.IO, and structured-JSON AI orchestration (Gemini API / OpenAI API with deterministic fallback).

## Multi-Agent AI Architecture

1. **Agent 1: Disaster Monitoring Agent** (`backend/src/agents/disasterMonitoringAgent.js`)
   - Evaluates rainfall, wind speed, flood depth, seismic magnitude, and visibility to compute `riskScore`, `severity`, and emergency alerts.
2. **Agent 2: Supply Inventory Agent** (`backend/src/agents/supplyInventoryAgent.js`)
   - Audits regional supplier stocks (`Drinking Water`, `Food Rations`, `Medicines`, `Blankets`, `Emergency Kits`) and ranks suppliers by availability, safety reserve compliance, and proximity.
3. **Agent 3: Emergency Prioritization Agent** (`backend/src/agents/emergencyPrioritizationAgent.js`)
   - Scores incoming relief requests (`Critical`, `High`, `Medium`, `Low`) from affected population, medical urgency, disaster severity, and survival supply criticality.
4. **Agent 4: Route Optimization Agent** (`backend/src/agents/routeOptimizationAgent.js`)
   - Implements safety-weighted **A\* / Dijkstra pathfinding** on the regional road graph, prioritizing route safety over raw speed and avoiding blocked/flooded corridors.
5. **Agent 5: Vehicle and Fleet Management Agent** (`backend/src/agents/vehicleFleetAgent.js`)
   - Evaluates carrying capacity, `>= 25%` fuel floor, terrain compatibility (`Amphibious Carrier`, `All-Terrain 4x4`, `Medical Van`, `Cargo Helicopter`), and flags delayed/maintenance units.
6. **Agent 6: Logistics Coordination Agent** (`backend/src/agents/logisticsCoordinationAgent.js`)
   - Central decision coordinator synthesizing outputs from all specialized agents into relief orders and handling autonomous rerouting during road disruptions.
7. **Agent 7: Human Oversight and Evaluation Agent** (`backend/src/agents/humanOversightAgent.js`)
   - Enforces non-bypassable safety constraints, flags high-risk corridors or low-reserve allocations for human commander approval, and logs an immutable audit trail.

## Quick Start

1. Configure environment variables in `backend/.env` (optional `GEMINI_API_KEY` or `OPENAI_API_KEY`; defaults to `auto` with deterministic fallback and embedded MongoDB fallback when no local `mongod` is running).
2. Install dependencies:
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```
3. Run tests:
   ```bash
   npm --prefix backend test
   ```
4. Start backend & frontend:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
5. Demo Commander credentials: `commander@resqflow.ai` / `resqflow123`
