import { io, Socket } from 'socket.io-client';

// In production (single Render/Railway service) or Vite dev proxy, connect to same origin.
// Optionally allow VITE_SERVER_URL override when frontend is hosted separately (e.g. Vercel/Netlify).
const SERVER_URL = import.meta.env.VITE_SERVER_URL || undefined;

export const socket: Socket = io(SERVER_URL, {
  transports: ['websocket', 'polling'],
  autoConnect: true,
});
