import express from 'express';
import { Vehicle } from '../models/Vehicle.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const vehicles = await Vehicle.find().sort({ vehicleId: 1 }).lean();
    return res.json({ vehicles });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:vehicleId', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const allowed = {};
    if (req.body.fuelPercent !== undefined) allowed.fuelPercent = Math.min(100, Math.max(0, Number(req.body.fuelPercent)));
    if (req.body.status !== undefined) allowed.status = req.body.status;

    const vehicle = await Vehicle.findOneAndUpdate(
      { vehicleId: req.params.vehicleId },
      { $set: allowed },
      { new: true }
    );
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    req.app.get('io')?.emit('vehicle:updated', vehicle);
    return res.json({ vehicle });
  } catch (err) {
    return next(err);
  }
});

export default router;
