import express from 'express';
import { ReliefOrder } from '../models/ReliefOrder.js';
import { ReliefRequest } from '../models/ReliefRequest.js';
import { AgentExecutionLog } from '../models/AgentExecutionLog.js';
import { allocateResourcesForOrder } from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const orders = await ReliefOrder.find().sort({ createdAt: -1 }).lean();
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.post('/:orderId/oversight', requireAuth, requireRole('commander', 'operator'), async (req, res, next) => {
  try {
    const { action, notes = '' } = req.body; // action: 'approve' | 'reject'
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: "Action must be 'approve' or 'reject'." });
    }

    const order = await ReliefOrder.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ error: 'Relief order not found' });

    const reviewer = `${req.user.name} (${req.user.badgeId || req.user.role})`;

    if (action === 'approve') {
      // Enforce non-bypassable constraint: cannot approve if no route or no vehicle exists
      if (!order.route || order.route.length < 2 || order.vehicle === 'UNASSIGNED') {
        return res.status(400).json({
          error: 'Safety constraint violation: cannot approve order without a valid vehicle and unobstructed route.',
        });
      }
      order.status = 'Dispatched';
      order.oversight.decision = 'Approved';
      order.oversight.requiresHumanApproval = false;
      order.oversight.approvedBy = reviewer;
      order.oversight.reviewedAt = new Date();
      order.oversight.overrideNotes = notes;
      order.timeline.push({
        timestamp: new Date(),
        event: `Human Commander approved high-risk dispatch. ${notes}`,
        actor: reviewer,
      });
      await order.save();
      await allocateResourcesForOrder(order);
      await ReliefRequest.updateOne({ requestId: order.requestId }, { status: 'Dispatched' });
    } else {
      order.status = 'Rejected';
      order.oversight.decision = 'Rejected';
      order.oversight.requiresHumanApproval = false;
      order.oversight.approvedBy = reviewer;
      order.oversight.reviewedAt = new Date();
      order.oversight.overrideNotes = notes;
      order.timeline.push({
        timestamp: new Date(),
        event: `Human Commander rejected proposed dispatch. ${notes}`,
        actor: reviewer,
      });
      await order.save();
      await ReliefRequest.updateOne({ requestId: order.requestId }, { status: 'Rejected' });
    }

    await AgentExecutionLog.create({
      runId: order.orchestrationRunId,
      agentName: 'Human Oversight and Evaluation Agent',
      agentNumber: 7,
      stepOrder: 9,
      status: action === 'approve' ? 'Success' : 'Warning',
      mode: 'deterministic',
      inputPayload: { orderId: order.orderId, action, notes },
      outputPayload: { decision: order.oversight.decision, approvedBy: reviewer, orderStatus: order.status },
      reasoning: `Human commander ${action}d order ${order.orderId}: ${notes || 'Verified against safety policy.'}`,
      durationMs: 3,
      safetyChecksPassed: true,
    });

    req.app.get('io')?.emit('order:updated', order);
    return res.json({ order });
  } catch (err) {
    return next(err);
  }
});

export default router;
