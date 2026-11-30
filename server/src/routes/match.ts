import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const MODE_PRESETS: Record<string, { maxMessagesPerPlayer: number; timePerTurnSeconds: number }> = {
  BLITZ:   { maxMessagesPerPlayer: 5,  timePerTurnSeconds: 60 },
  RAPID:   { maxMessagesPerPlayer: 3,  timePerTurnSeconds: 180 },
  CLASSIC: { maxMessagesPerPlayer: 3,  timePerTurnSeconds: 600 },
  DAILY:   { maxMessagesPerPlayer: 5,  timePerTurnSeconds: 86400 },
};

// POST /api/matches — create a new challenge (requires auth)
router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { categoryId, thesis, mode, maxMessagesPerPlayer, timePerTurnSeconds } = req.body;
    const defenderId = (req as any).userId;

    if (!Number.isInteger(Number(categoryId)) || !Number(categoryId) || typeof thesis !== 'string' || !thesis.trim() || typeof mode !== 'string') {
      return res.status(400).json({ error: 'categoryId, thesis, and mode are required' });
    }
    if (thesis.trim().length > 280) {
      return res.status(400).json({ error: 'Thesis must be 280 characters or fewer' });
    }

    // Resolve preset or custom values
    let msgLimit = maxMessagesPerPlayer;
    let turnTime = timePerTurnSeconds;
    if (mode !== 'CUSTOM') {
      const preset = MODE_PRESETS[mode];
      if (!preset) return res.status(400).json({ error: 'Invalid mode' });
      msgLimit = preset.maxMessagesPerPlayer;
      turnTime = preset.timePerTurnSeconds;
    } else {
      if (!Number.isInteger(msgLimit) || !Number.isInteger(turnTime) || msgLimit < 1 || msgLimit > 20 || turnTime < 10 || turnTime > 86400) {
        return res.status(400).json({ error: 'CUSTOM mode requires maxMessagesPerPlayer and timePerTurnSeconds' });
      }
    }

    const creator = await prisma.user.findUnique({ where: { id: defenderId }, select: { isBanned: true, isMuted: true } });
    if (!creator || creator.isBanned || creator.isMuted) return res.status(403).json({ error: 'Account is restricted from creating matches' });
    if (!await prisma.category.findUnique({ where: { id: Number(categoryId) }, select: { id: true } })) return res.status(400).json({ error: 'Invalid categoryId' });

    const match = await prisma.match.create({
      data: {
        categoryId: Number(categoryId),
        thesis: thesis.trim(),
        mode,
        maxMessagesPerPlayer: msgLimit,
        timePerTurnSeconds: turnTime,
        defenderId,
      },
      include: { category: true, defender: true },
    });

    res.json(match);
  } catch (err) {
    console.error('Create match error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/matches/:id/accept — accept a challenge (requires auth)
router.post('/:id/accept', requireAuth, async (req: Request, res: Response) => {
  try {
    const matchId = req.params.id;
    const attackerId = (req as any).userId;

    const attacker = await prisma.user.findUnique({ where: { id: attackerId }, select: { isBanned: true, isMuted: true } });
    if (!attacker || attacker.isBanned || attacker.isMuted) return res.status(403).json({ error: 'Account is restricted from joining matches' });

    const existing = await prisma.match.findUnique({ where: { id: matchId } });
    if (!existing) return res.status(404).json({ error: 'Match not found' });
    if (existing.status !== 'WAITING') return res.status(400).json({ error: 'Match is not in WAITING status' });
    if (existing.defenderId === attackerId) return res.status(400).json({ error: 'You cannot accept your own challenge' });

    const now = new Date();
    const claimed = await prisma.match.updateMany({
      where: { id: matchId, status: 'WAITING', defenderId: { not: attackerId } },
      data: {
        attackerId,
        status: 'LIVE',
        currentTurnUserId: existing.defenderId, // defender goes first
        turnExpiresAt: new Date(now.getTime() + existing.timePerTurnSeconds * 1000),
        startedAt: now,
      },
    });
    if (claimed.count !== 1) return res.status(409).json({ error: 'Match is no longer available' });
    const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId }, include: { category: true, defender: true, attacker: true } });

    // Socket notification is handled in socketHandler.ts
    res.json(match);
  } catch (err) {
    console.error('Accept match error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/matches/:id — get full match data
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: {
        category: true,
        defender: true,
        attacker: true,
        messages: { orderBy: { turnNumber: 'asc' }, include: { author: { select: { id: true, username: true } } } },
        spectatorMessages: { orderBy: { createdAt: 'asc' }, include: { author: { select: { id: true, username: true } } } },
        votes: true,
        archiveComments: { orderBy: { createdAt: 'asc' }, include: { author: { select: { id: true, username: true } } } },
      },
    });
    if (!match) return res.status(404).json({ error: 'Match not found' });
    res.json(match);
  } catch (err) {
    console.error('Get match error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/matches/:id/comments — add a comment to a finished match (requires auth)
router.post('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  try {
    const matchId = req.params.id;
    const authorId = (req as any).userId;
    const { content } = req.body;

    if (typeof content !== 'string' || !content.trim() || content.trim().length > 1000) return res.status(400).json({ error: 'content must be 1-1000 characters' });

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.status !== 'FINISHED') return res.status(400).json({ error: 'Comments only allowed on finished matches' });

    const comment = await prisma.archiveComment.create({
      data: { matchId, authorId, content: content.trim() },
      include: { author: true },
    });
    res.json(comment);
  } catch (err) {
    console.error('Add comment error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/matches — list matches with optional filters
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, category, mode } = req.query as Record<string, string | undefined>;
    const where: any = {};
    if (status) where.status = status;
    if (category) where.category = { slug: category };
    if (mode) where.mode = mode;

    const matches = await prisma.match.findMany({
      where,
      include: { category: true, defender: true, attacker: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(matches);
  } catch (err) {
    console.error('List matches error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
