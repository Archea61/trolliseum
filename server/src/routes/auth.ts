import { prisma } from '../prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Request, Response, Router } from 'express';
import { JWT_SECRET, requireAuth } from '../middleware/auth';

const router = Router();

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'username, email and password are required' });
    }
    if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 30 || typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: 'Username must be 3-30 characters, email valid, and password 8-72 characters' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ username: username.trim() }, { email: normalizedEmail }] },
    });
    if (existing) {
      return res.status(400).json({ error: 'User with this username or email already exists' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username: username.trim(), email: normalizedEmail, passwordHash },
    });
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: {
        id: user.id, username: user.username, email: user.email,
        eloRating: user.eloRating, role: user.role,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 72) return res.status(400).json({ error: 'Invalid credentials' });
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    // Check ban
    if (user.isBanned) {
      const msg = user.banExpiresAt
        ? `Вы забанены до ${user.banExpiresAt.toISOString()}. Причина: ${user.banReason}`
        : `Вы забанены навсегда. Причина: ${user.banReason}`;
      return res.status(403).json({ error: msg });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(400).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: {
        id: user.id, username: user.username, email: user.email,
        eloRating: user.eloRating, role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      id: user.id, username: user.username, email: user.email,
      eloRating: user.eloRating, matchesPlayed: user.matchesPlayed,
      wins: user.wins, losses: user.losses, draws: user.draws,
      avatarUrl: user.avatarUrl, role: user.role,
      isBanned: user.isBanned, isMuted: user.isMuted,
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
