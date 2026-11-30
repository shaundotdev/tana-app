// Set EXPO_PUBLIC_API_URL in app/.env (e.g. http://192.168.1.10:8000 for a phone on your LAN,
// or your Railway URL once deployed).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';
export const WS_URL = API_URL.replace(/^http/, 'ws');
