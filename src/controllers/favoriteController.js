export async function listFavorites(req, res) {
  const { data, error } = await req.supabase
    .from("favorites")
    .select("product_id, created_at, products(*)")
    .eq("user_id", req.user.id);

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ favorites: data || [] });
}

export async function addFavorite(req, res) {
  const { error } = await req.supabase.from("favorites").upsert({
    user_id: req.user.id,
    product_id: req.params.productId,
  });

  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ status: "added" });
}

export async function removeFavorite(req, res) {
  const { error } = await req.supabase
    .from("favorites")
    .delete()
    .eq("user_id", req.user.id)
    .eq("product_id", req.params.productId);

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ status: "removed" });
}
