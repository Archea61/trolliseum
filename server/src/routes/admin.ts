import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { requireAuth, requireAdmin } from '../middleware/auth';

const router = Router();

// All admin routes require auth + admin role
router.use(requireAuth);
router.use(requireAdmin as any);

// ==================== USERS MANAGEMENT ====================

// GET /api/admin/users — list all users with stats
router.get('/users', async (_req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, username: true, email: true, role: true,
        eloRating: true, matchesPlayed: true, wins: true, losses: true, draws: true,
        isBanned: true, banReason: true, banExpiresAt: true, isMuted: true,
        createdAt: true,
        _count: { select: { reportsFiled: true, reportsAgainst: true, warningsReceived: true } },
      },
    });
    res.json(users);
  } catch (err) {
    console.error('Admin get users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/ban — ban a user
router.post('/users/:id/ban', async (req: Request, res: Response) => {
  try {
    const { reason, durationDays } = req.body;
    if (durationDays !== undefined && (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 36500)) {
      return res.status(400).json({ error: 'durationDays must be an integer between 1 and 36500' });
    }
    if (typeof reason !== 'undefined' && (typeof reason !== 'string' || reason.length > 500)) {
      return res.status(400).json({ error: 'reason must be at most 500 characters' });
    }
    const banExpiresAt = durationDays
      ? new Date(Date.now() + durationDays * 86400000)
      : null; // permanent

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isBanned: true, banReason: reason || 'Нарушение правил', banExpiresAt },
    });
    res.json({ message: `User ${user.username} banned`, user });
  } catch (err) {
    console.error('Ban user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/unban — unban a user
router.post('/users/:id/unban', async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isBanned: false, banReason: null, banExpiresAt: null },
    });
    res.json({ message: `User ${user.username} unbanned`, user });
  } catch (err) {
    console.error('Unban user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/mute — mute (disable match participation)
router.post('/users/:id/mute', async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isMuted: true },
    });
    res.json({ message: `User ${user.username} muted`, user });
  } catch (err) {
    console.error('Mute user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/unmute
router.post('/users/:id/unmute', async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isMuted: false },
    });
    res.json({ message: `User ${user.username} unmuted`, user });
  } catch (err) {
    console.error('Unmute user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/warn — issue a warning
router.post('/users/:id/warn', async (req: Request, res: Response) => {
  try {
    const adminId = (req as any).userId;
    const admin = await prisma.user.findUnique({ where: { id: adminId } });
    const { reason } = req.body;
    if (typeof reason !== 'string' || !reason.trim() || reason.length > 1000) return res.status(400).json({ error: 'reason must be 1-1000 characters' });

    const warning = await prisma.warning.create({
      data: {
        userId: req.params.id,
        reason: reason.trim(),
        issuedBy: admin?.username || 'admin',
      },
    });

    // Also fetch user warnings count
    const count = await prisma.warning.count({ where: { userId: req.params.id } });

    res.json({ warning, totalWarnings: count });
  } catch (err) {
    console.error('Warn user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users/:id/warnings — list warnings for a user
router.get('/users/:id/warnings', async (req: Request, res: Response) => {
  try {
    const warnings = await prisma.warning.findMany({
      where: { userId: req.params.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(warnings);
  } catch (err) {
    console.error('Get warnings error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/role — change user role
router.post('/users/:id/role', async (req: Request, res: Response) => {
  try {
    const { role } = req.body;
    if ((req as any).userRole !== 'ADMIN') return res.status(403).json({ error: 'Administrator access required' });
    if (req.params.id === (req as any).userId && role !== 'ADMIN') return res.status(400).json({ error: 'You cannot remove your own administrator role' });
    if (!['USER', 'MODERATOR', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
    });
    res.json({ message: `User ${user.username} role set to ${role}`, user });
  } catch (err) {
    console.error('Change role error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== REPORTS MANAGEMENT ====================

// GET /api/admin/reports — list all reports
router.get('/reports', async (req: Request, res: Response) => {
  try {
    const { status, type } = req.query as Record<string, string | undefined>;
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;

    const reports = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, username: true } },
        targetUser: { select: { id: true, username: true } },
      },
    });
    res.json(reports);
  } catch (err) {
    console.error('Get reports error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/reports/:id — get single report
router.get('/reports/:id', async (req: Request, res: Response) => {
  try {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: {
        author: { select: { id: true, username: true, email: true } },
        targetUser: { select: { id: true, username: true, email: true, isBanned: true, isMuted: true } },
      },
    });
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json(report);
  } catch (err) {
    console.error('Get report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/reports/:id — update report status & respond
router.patch('/reports/:id', async (req: Request, res: Response) => {
  try {
    const { status, adminResponse } = req.body;
    const data: any = {};
    if (status) data.status = status;
    if (adminResponse !== undefined) data.adminResponse = adminResponse;

    const report = await prisma.report.update({
      where: { id: req.params.id },
      data,
      include: {
        author: { select: { id: true, username: true } },
        targetUser: { select: { id: true, username: true } },
      },
    });
    res.json(report);
  } catch (err) {
    console.error('Update report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== STATS ====================

// GET /api/admin/stats — dashboard stats
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const [totalUsers, totalMatches, liveMatches, totalReports, openReports] = await Promise.all([
      prisma.user.count(),
      prisma.match.count(),
      prisma.match.count({ where: { status: 'LIVE' } }),
      prisma.report.count(),
      prisma.report.count({ where: { status: 'OPEN' } }),
    ]);
    res.json({ totalUsers, totalMatches, liveMatches, totalReports, openReports });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
