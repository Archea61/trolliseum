import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const token = localStorage.getItem('token');
    socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function refreshSocket() {
  if (!socket) return;
  const token = localStorage.getItem('token');
  socket.auth = { token };
  if (socket.connected) socket.disconnect();
  socket.connect();
}
