export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: "Route not found" });
}

export function errorHandler(err, _req, res, _next) {
  const status = err.status || (err.message === "Origin not allowed by CORS" ? 403 : 500);
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Unexpected error";

  if (status >= 500) {
    console.error("[error]", err);
  }
  res.status(status).json({ error: message });
}
