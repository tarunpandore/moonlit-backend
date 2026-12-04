import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/me", async (req, res) => {
  const [{ data: profile, error: pErr }, { data: addresses, error: aErr }] =
    await Promise.all([
      req.supabase.from("profiles").select("*").eq("id", req.user.id).maybeSingle(),
      req.supabase
        .from("addresses")
        .select("*")
        .eq("user_id", req.user.id)
        .order("created_at", { ascending: false }),
    ]);

  if (pErr) return res.status(400).json({ error: pErr.message });
  if (aErr) return res.status(400).json({ error: aErr.message });
  return res.json({ user: req.user, profile, addresses: addresses || [] });
});

router.patch("/me", async (req, res) => {
  const { username, phoneNumber } = req.body || {};
  const { data, error } = await req.supabase
    .from("profiles")
    .update({
      ...(username !== undefined ? { username } : {}),
      ...(phoneNumber !== undefined ? { phone_number: phoneNumber } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.user.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ profile: data });
});

router.post("/me/addresses", async (req, res) => {
  const { label, line1, city, state, postalCode, country, isDefault } = req.body || {};
  if (!line1 || !city || !state || !postalCode) {
    return res
      .status(400)
      .json({ error: "line1, city, state, and postalCode are required" });
  }

  const { data, error } = await req.supabase
    .from("addresses")
    .insert({
      user_id: req.user.id,
      label: label || "Home",
      line1,
      city,
      state,
      postal_code: postalCode,
      country: country || "IN",
      is_default: Boolean(isDefault),
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ address: data });
});

export default router;
