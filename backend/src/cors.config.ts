export function getCorsOptions() {
  const configuredOrigin = process.env.CORS_ORIGIN?.trim();
  const origins = new Set(
    [configuredOrigin, 'http://localhost:5173'].filter(
      (origin): origin is string => Boolean(origin),
    ),
  );

  return {
    origin: [...origins],
  };
}
