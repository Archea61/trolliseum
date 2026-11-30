import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';

export const JWT_SECRET: string = process.env.JWT_SECRET || 'development-only-change-this-secret-123456';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set and contain at least 32 characters in production');
}

/**
 * Authentication middleware.
 * Extracts JWT from "Authorization: Bearer <token>" header,
 * verifies it and attaches userId to req.
 */
export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    (req as any).userId = null;
    return next();
  }
  const token = authHeader.split(' ')[1];
  if (!token) {
    (req as any).userId = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
    (req as any).userId = payload.userId;
  } catch {
    (req as any).userId = null;
  }
  next();
}

/**
 * Guard middleware — returns 401 if user is not authenticated.
 * Use after authMiddleware on routes that require login.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!(req as any).userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

/**
 * Guard middleware — returns 403 if user is not an admin.
 * Must be used after requireAuth.
 */
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || (user.role !== 'ADMIN' && user.role !== 'MODERATOR')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    (req as any).userRole = user.role;
    next();
  } catch (err) {
    console.error('Admin check error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function requireAdminRole(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role !== 'ADMIN') return res.status(403).json({ error: 'Administrator access required' });
    next();
  } catch (err) {
    console.error('Administrator check error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
