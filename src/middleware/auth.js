import { getAdminClient, getAnonClient, getUserClient } from "../config/supabase.js";

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: "Missing Bearer token" });
  }

  try {
    const { data, error } = await getAnonClient().auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    req.user = data.user;
    req.accessToken = token;
    req.supabase = getUserClient(token);
    return next();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

export async function requireAdmin(req, res, next) {
  try {
    const { data, error } = await getAdminClient()
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (error || data?.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    return next();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
