import { Router } from "express";
import { getAnonClient } from "../config/supabase.js";

const router = Router();

router.get("/categories", async (_req, res) => {
  const { data, error } = await getAnonClient()
    .from("categories")
    .select("*")
    .order("name");
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ categories: data });
});

router.get("/products", async (req, res) => {
  const { category, audience, q, sort = "newest", page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));
  const from = (pageNum - 1) * limitNum;
  const to = from + limitNum - 1;

  let query = getAnonClient()
    .from("products")
    .select("*", { count: "exact" })
    .eq("is_active", true);

  if (category) query = query.eq("category_slug", category);
  if (audience) query = query.eq("audience", audience);
  if (q) query = query.ilike("title", `%${q}%`);

  if (sort === "price_asc") query = query.order("price_paise", { ascending: true });
  else if (sort === "price_desc") query = query.order("price_paise", { ascending: false });
  else if (sort === "rating") query = query.order("rating", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  const { data, error, count } = await query.range(from, to);
  if (error) return res.status(400).json({ error: error.message });

  return res.json({
    products: data,
    pagination: { page: pageNum, limit: limitNum, total: count ?? 0 },
  });
});

router.get("/products/:id", async (req, res) => {
  const { data, error } = await getAnonClient()
    .from("products")
    .select("*")
    .eq("id", req.params.id)
    .eq("is_active", true)
    .single();

  if (error) return res.status(404).json({ error: "Product not found" });
  return res.json({ product: data });
});

export default router;
