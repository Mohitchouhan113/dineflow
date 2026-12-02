import { io } from "socket.io-client";

// In dev, connect to the Vite origin so its proxy forwards /socket.io.
const SOCKET_URL = import.meta.env.DEV
  ? window.location.origin
  : import.meta.env.VITE_API_URL || window.location.origin;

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
