export function getCorsOptions() {
  return {
    origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  };
}
