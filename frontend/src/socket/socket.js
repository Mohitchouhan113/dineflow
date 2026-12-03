import { io } from "socket.io-client";

/**
 * Socket.IO must talk to the Express backend, never to the static frontend
 * host. In dev we stay on the Vite origin so its proxy forwards /socket.io.
 * In production we use VITE_API_URL and drop any `/api` suffix, because the
 * socket handshake lives at the server root.
 */
export function resolveSocketUrl() {
  if (import.meta.env.DEV) return window.location.origin;

  const apiUrl = import.meta.env.VITE_API_URL;
  if (!apiUrl) return window.location.origin;

  return String(apiUrl)
    .trim()
    .replace(/\/+$/, "") // trailing slashes
    .replace(/\/api$/i, ""); // API prefix is REST-only
}

const SOCKET_URL = resolveSocketUrl();

// Single shared socket instance
const socket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

export default socket;
