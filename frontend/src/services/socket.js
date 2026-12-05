import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || '';
const DERIVED_SOCKET_ORIGIN = API_URL
  ? API_URL.startsWith('http')
    ? API_URL.replace(/\/api\/?$/, '')
    : typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:5000'
  : typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? window.location.origin
    : 'http://localhost:5000';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || DERIVED_SOCKET_ORIGIN;

let socketInstance = null;
let currentAuthToken = null;

export function getSocket() {
  const token = localStorage.getItem('cpns_access_token') || null;
  if (!socketInstance) {
    currentAuthToken = token;
    socketInstance = io(SOCKET_URL, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    });
  } else if (token !== currentAuthToken) {
    currentAuthToken = token;
    socketInstance.auth = { token };
    if (socketInstance.connected) {
      socketInstance.disconnect();
    }
    socketInstance.connect();
  } else {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
  }
  return socketInstance;
}

export function disconnectSocket() {
  currentAuthToken = null;
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
