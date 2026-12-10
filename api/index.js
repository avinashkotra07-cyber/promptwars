import { connectDatabase } from '../backend/src/config/db.js';
import { seedDatabase } from '../backend/src/services/seedService.js';
import { orchestrateEmergencyResponse } from '../backend/src/agents/orchestrator.js';
import { ReliefOrder } from '../backend/src/models/ReliefOrder.js';
import { createApp } from '../backend/src/app.js';

const app = createApp();
let initPromise = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDatabase();
      await seedDatabase();
      const orderCount = await ReliefOrder.countDocuments();
      if (orderCount === 0) {
        await orchestrateEmergencyResponse({ requestId: 'REQ001' }).catch(() => {});
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req, res) {
  try {
    if (req.url !== '/api/health') {
      await ensureInitialized();
    }
    return app(req, res);
  } catch (err) {
    console.error('[Vercel API Init Error]', err);
    return res.status(500).json({
      error: 'Backend initialization failed',
      details: err.message,
      hint: 'Ensure MONGO_URI (MongoDB Atlas connection string) is configured in Vercel Environment Variables.',
    });
  }
}
