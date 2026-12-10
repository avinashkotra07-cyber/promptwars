import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import disasterRoutes from './routes/disasterRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import networkRoutes from './routes/networkRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import agentRoutes from './routes/agentRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : [env.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'RESQFLOW Swarm API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/disasters', disasterRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/network', networkRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/agents', agentRoutes);

  if (fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
    app.use(express.static(frontendDistDir));
    app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(frontendDistDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}
