const ALLOWED_SIZES = new Set([
  "Compact",
  "Standard",
  "Tall",
  "3-Module",
  "5-Module",
  "One Size",
  "S",
  "M",
  "L",
]);

export async function getCart(req, res) {
  const { data, error } = await req.supabase
    .from("cart_items")
    .select("id, product_id, quantity, size, products(id, title, price_paise, image_url, stock)")
    .eq("user_id", req.user.id)
    .order("created_at", { ascending: true });

  if (error) return res.status(400).json({ error: error.message });

  const items = data || [];
  const subtotalPaise = items.reduce(
    (sum, item) => sum + (item.products?.price_paise || 0) * item.quantity,
    0
  );

  return res.json({ items, subtotalPaise });
}

export async function addCartItem(req, res) {
  const { productId, quantity = 1, size = "M" } = req.body || {};
  if (!productId || !Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: "productId and integer quantity >= 1 are required" });
  }
  if (!ALLOWED_SIZES.has(size)) {
    return res.status(400).json({ error: "Invalid size" });
  }

  const { data: product, error: pErr } = await req.supabase
    .from("products")
    .select("id, stock, is_active")
    .eq("id", productId)
    .eq("is_active", true)
    .maybeSingle();

  if (pErr || !product) {
    return res.status(404).json({ error: "Product not found" });
  }

  const { data: existing } = await req.supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("user_id", req.user.id)
    .eq("product_id", productId)
    .eq("size", size)
    .maybeSingle();

  const nextQty = existing ? existing.quantity + quantity : quantity;
  if (nextQty > product.stock) {
    return res.status(409).json({ error: `Only ${product.stock} in stock` });
  }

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
}

export async function updateCartItem(req, res) {
  const { quantity, size = "M" } = req.body || {};
  if (!Number.isInteger(quantity)) {
    return res.status(400).json({ error: "integer quantity is required" });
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

  const { data: product } = await req.supabase
    .from("products")
    .select("stock")
    .eq("id", req.params.productId)
    .eq("is_active", true)
    .maybeSingle();

  if (!product) return res.status(404).json({ error: "Product not found" });
  if (quantity > product.stock) {
    return res.status(409).json({ error: `Only ${product.stock} in stock` });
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
}

export async function removeCartItem(req, res) {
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
}
