import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

// POST /api/reports — submit a report (requires auth)
router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const authorId = (req as any).userId;
    const { type, subject, description, targetUserId } = req.body;

    if (!type || !subject || !description) {
      return res.status(400).json({ error: 'type, subject, and description are required' });
    }
    if (!['BUG', 'PLAYER', 'OTHER'].includes(type)) {
      return res.status(400).json({ error: 'type must be BUG, PLAYER, or OTHER' });
    }
    if (type === 'PLAYER' && !targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required for PLAYER reports' });
    }

    const report = await prisma.report.create({
      data: {
        type,
        subject,
        description,
        authorId,
        targetUserId: type === 'PLAYER' ? targetUserId : null,
      },
      include: {
        author: { select: { id: true, username: true } },
      },
    });
    res.json(report);
  } catch (err) {
    console.error('Create report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/reports/my — get current user's reports
router.get('/my', requireAuth, async (req: Request, res: Response) => {
  try {
    const authorId = (req as any).userId;
    const reports = await prisma.report.findMany({
      where: { authorId },
      orderBy: { createdAt: 'desc' },
      include: {
        targetUser: { select: { id: true, username: true } },
      },
    });
    res.json(reports);
  } catch (err) {
    console.error('Get my reports error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
