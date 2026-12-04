import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getAnonClient } from "./config/supabase.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiLimiter, parseCorsOrigin } from "./middleware/security.js";
import adminRoutes from "./routes/admin.js";
import authRoutes from "./routes/auth.js";
import cartRoutes from "./routes/cart.js";
import catalogRoutes from "./routes/catalog.js";
import favoriteRoutes from "./routes/favorites.js";
import orderRoutes from "./routes/orders.js";
import userRoutes from "./routes/users.js";

const app = express();
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: parseCorsOrigin(process.env.CORS_ORIGIN) }));
app.use(express.json({ limit: "100kb" }));

app.get("/health", async (_req, res) => {
  const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
  if (!configured) {
    return res.json({ status: "ok", service: "moonlit-backend", db: "unconfigured" });
  }
  try {
    const { error } = await getAnonClient().from("categories").select("id").limit(1);
    if (error) {
      return res.status(503).json({ status: "degraded", service: "moonlit-backend", db: "error" });
    }
    return res.json({ status: "ok", service: "moonlit-backend", db: "connected" });
  } catch {
    return res.status(503).json({ status: "degraded", service: "moonlit-backend", db: "unreachable" });
  }
});

app.use("/api/v1", apiLimiter);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1", catalogRoutes);
app.use("/api/v1/favorites", favoriteRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
