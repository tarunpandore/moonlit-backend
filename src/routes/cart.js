import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const { data, error } = await req.supabase
    .from("cart_items")
    .select("id, product_id, quantity, size, products(id, title, price_paise, image_url, stock)")
    .eq("user_id", req.user.id)
    .order("created_at", { ascending: true });

  if (error) return res.status(400).json({ error: error.message });

  const subtotalPaise = (data || []).reduce(
    (sum, item) => sum + (item.products?.price_paise || 0) * item.quantity,
    0
  );

  return res.json({ items: data || [], subtotalPaise });
});

router.post("/items", async (req, res) => {
  const { productId, quantity = 1, size = "M" } = req.body || {};
  if (!productId || quantity < 1) {
    return res.status(400).json({ error: "productId and positive quantity are required" });
  }

  const { data: existing } = await req.supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("user_id", req.user.id)
    .eq("product_id", productId)
    .eq("size", size)
    .maybeSingle();

  const nextQty = existing ? existing.quantity + quantity : quantity;
  const { data, error } = await req.supabase
    .from("cart_items")
    .upsert(
      {
        ...(existing ? { id: existing.id } : {}),
        user_id: req.user.id,
        product_id: productId,
        quantity: nextQty,
        size,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,product_id,size" }
    )
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ item: data });
});

router.patch("/items/:productId", async (req, res) => {
  const { quantity, size = "M" } = req.body || {};
  if (typeof quantity !== "number") {
    return res.status(400).json({ error: "numeric quantity is required" });
  }

  if (quantity <= 0) {
    const { error } = await req.supabase
      .from("cart_items")
      .delete()
      .eq("user_id", req.user.id)
      .eq("product_id", req.params.productId)
      .eq("size", size);
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ deleted: true });
  }

  const { data, error } = await req.supabase
    .from("cart_items")
    .update({ quantity, updated_at: new Date().toISOString() })
    .eq("user_id", req.user.id)
    .eq("product_id", req.params.productId)
    .eq("size", size)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ item: data });
});

router.delete("/items/:productId", async (req, res) => {
  const size = req.query.size;
  let query = req.supabase
    .from("cart_items")
    .delete()
    .eq("user_id", req.user.id)
    .eq("product_id", req.params.productId);
  if (size) query = query.eq("size", size);

  const { error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ status: "removed" });
});

export default router;
