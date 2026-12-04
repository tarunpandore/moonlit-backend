import { Router } from "express";
import { getAdminClient } from "../config/supabase.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/analytics", async (_req, res) => {
  const admin = getAdminClient();
  const [{ data: orders, error: oErr }, { data: lowStock, error: pErr }] =
    await Promise.all([
      admin.from("orders").select("status, total_paise"),
      admin.from("products").select("id, title, stock").lt("stock", 5).eq("is_active", true),
    ]);

  if (oErr) return res.status(400).json({ error: oErr.message });
  if (pErr) return res.status(400).json({ error: pErr.message });

  const paidOrders = (orders || []).filter((o) =>
    ["PAID", "PACKED", "SHIPPED", "DELIVERED"].includes(o.status)
  );
  const revenuePaise = paidOrders.reduce((sum, o) => sum + o.total_paise, 0);

  return res.json({
    totalOrders: (orders || []).length,
    paidOrders: paidOrders.length,
    revenuePaise,
    lowStockProducts: lowStock || [],
  });
});

router.post("/products", async (req, res) => {
  const {
    title,
    description = "",
    imageUrl,
    seller = "MoonLit",
    categorySlug,
    audience = "unisex",
    pricePaise,
    stock = 0,
  } = req.body || {};

  if (!title || !imageUrl || !categorySlug || typeof pricePaise !== "number") {
    return res.status(400).json({
      error: "title, imageUrl, categorySlug, and numeric pricePaise are required",
    });
  }

  const { data, error } = await getAdminClient()
    .from("products")
    .insert({
      title,
      description,
      image_url: imageUrl,
      seller,
      category_slug: categorySlug,
      audience,
      price_paise: pricePaise,
      stock,
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ product: data });
});

router.patch("/products/:id", async (req, res) => {
  const { title, description, pricePaise, stock, isActive } = req.body || {};
  const { data, error } = await getAdminClient()
    .from("products")
    .update({
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(pricePaise !== undefined ? { price_paise: pricePaise } : {}),
      ...(stock !== undefined ? { stock } : {}),
      ...(isActive !== undefined ? { is_active: isActive } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ product: data });
});

router.delete("/products/:id", async (req, res) => {
  const { data, error } = await getAdminClient()
    .from("products")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ archived: true, product: data });
});

router.get("/orders", async (_req, res) => {
  const { data, error } = await getAdminClient()
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ orders: data || [] });
});

router.patch("/orders/:id/status", async (req, res) => {
  const { status } = req.body || {};
  const allowed = ["PENDING", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of ${allowed.join(", ")}` });
  }

  const { data, error } = await getAdminClient()
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ order: data });
});

export default router;
