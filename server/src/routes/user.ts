import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';

const router = Router();

// GET /api/users/leaderboard — top 50 by Elo
router.get('/leaderboard', async (_req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { eloRating: 'desc' },
      take: 50,
      select: {
        id: true,
        username: true,
        eloRating: true,
        matchesPlayed: true,
        wins: true,
        losses: true,
        draws: true,
        avatarUrl: true,
      },
    });
    res.json(users);
  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/users/:username — public profile
router.get('/:username', async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { username: req.params.username },
      select: {
        id: true,
        username: true,
        eloRating: true,
        matchesPlayed: true,
        wins: true,
        losses: true,
        draws: true,
        avatarUrl: true,
        createdAt: true,
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Also fetch recent matches
    const recentMatches = await prisma.match.findMany({
      where: {
        status: 'FINISHED',
        OR: [{ defenderId: user.id }, { attackerId: user.id }],
      },
      orderBy: { finishedAt: 'desc' },
      take: 20,
      include: { category: true, defender: true, attacker: true },
    });

    res.json({ ...user, recentMatches });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
