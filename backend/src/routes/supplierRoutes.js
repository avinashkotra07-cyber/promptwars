import express from 'express';
import { Supplier } from '../models/Supplier.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const suppliers = await Supplier.find().sort({ supplierId: 1 }).lean();
    return res.json({ suppliers });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:supplierId/inventory', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const { supplyType, quantity } = req.body;
    const supplier = await Supplier.findOne({ supplierId: req.params.supplierId });
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const item = supplier.inventory.find((i) => i.supplyType === supplyType);
    if (!item) {
      return res.status(400).json({ error: `Supply type '${supplyType}' not found at ${supplier.name}` });
    }
    item.quantity = Math.max(0, Number(quantity));
    await supplier.save();

    req.app.get('io')?.emit('supplier:updated', supplier);
    return res.json({ supplier });
  } catch (err) {
    return next(err);
  }
});

export default router;
