import rateLimit from "express-rate-limit";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === "string" && UUID_REGEX.test(value);
}

export function validateUuidParam(paramName = "id") {
  return (req, res, next) => {
    if (!isValidUuid(req.params[paramName])) {
      return res.status(400).json({ error: `Invalid ${paramName} format` });
    }
    return next();
  };
}

export function parseCorsOrigin(rawOrigin) {
  if (!rawOrigin || rawOrigin.trim() === "*") return "*";
  const allowed = rawOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return (origin, callback) => {
    if (!origin || allowed.includes(origin)) return callback(null, true);
    return callback(new Error("Origin not allowed by CORS"));
  };
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, try again later." },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Rate limit exceeded, slow down." },
});
