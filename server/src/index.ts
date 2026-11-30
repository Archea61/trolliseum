import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';

dotenv.config();

import authRouter from './routes/auth';
import matchRouter from './routes/match';
import categoryRouter from './routes/category';
import userRouter from './routes/user';
import adminRouter from './routes/admin';
import reportRouter from './routes/report';
import { authMiddleware } from './middleware/auth';
import { setupSocketHandlers } from './socket/socketHandler';

const app = express();
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '32kb' }));

// Auth middleware populates req.userId but does NOT block unauthenticated requests.
// Individual routes use `requireAuth` guard where needed.
app.use(authMiddleware);

app.use('/api/auth', authRouter);
app.use('/api/matches', matchRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/users', userRouter);
app.use('/api/admin', adminRouter);
app.use('/api/reports', reportRouter);

const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: { origin: allowedOrigins, credentials: true },
});

// Set up all Socket.io event handlers
setupSocketHandlers(io);

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`🏛️  Trolliseum server running on http://localhost:${PORT}`);
});

export { io };
