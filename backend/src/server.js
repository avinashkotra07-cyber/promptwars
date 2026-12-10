import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { seedDatabase } from './services/seedService.js';
import { startSimulationLoop } from './services/simulationService.js';
import { orchestrateEmergencyResponse } from './agents/orchestrator.js';
import { ReliefOrder } from './models/ReliefOrder.js';
import { createApp } from './app.js';

async function bootstrap() {
  await connectDatabase();
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: [env.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'PATCH'],
    },
  });

  app.set('io', io);

  io.on('connection', (socket) => {
    socket.emit('swarm:connected', {
      message: 'Connected to RESQFLOW Real-Time Logistics Swarm',
      timestamp: new Date().toISOString(),
    });
  });

  // Run an initial 7-agent swarm dispatch on REQ001 if no orders exist yet
  const orderCount = await ReliefOrder.countDocuments();
  if (orderCount === 0) {
    try {
      await orchestrateEmergencyResponse({
        requestId: 'REQ001',
        emitEvent: (evt, payload) => io.emit(evt, payload),
      });
    } catch (err) {
      console.warn('[Bootstrap Orchestration]', err.message);
    }
  }

  startSimulationLoop(io, 4500);

  server.listen(env.port, () => {
    console.log(`[RESQFLOW] Backend server & Socket.IO listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal Bootstrap Error]', err);
  process.exit(1);
});
