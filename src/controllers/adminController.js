import crypto from "node:crypto";
import { getAdminClient } from "../config/supabase.js";

function buildDailySeries(orders, users, days = 7) {
  const buckets = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { date: key, orders: 0, salesPaise: 0, users: 0 });
  }

  for (const o of orders) {
    const key = String(o.created_at || "").slice(0, 10);
    const b = buckets.get(key);
    if (b && o.status !== "CANCELLED") {
      b.orders += 1;
      b.salesPaise += o.total_paise || 0;
    }
  }

  for (const u of users) {
    const key = String(u.created_at || "").slice(0, 10);
    const b = buckets.get(key);
    if (b) b.users += 1;
  }

  return Array.from(buckets.values());
}

export async function getAnalytics(_req, res) {
  const admin = getAdminClient();
  const [
    { data: orders, error: oErr },
    { data: lowStock, error: pErr },
    { data: users, error: uErr },
  ] = await Promise.all([
    admin.from("orders").select("status, total_paise, created_at"),
    admin.from("products").select("id, title, stock").lt("stock", 5).eq("is_active", true),
    admin.from("profiles").select("id, created_at"),
  ]);

  if (oErr) return res.status(400).json({ error: oErr.message });
  if (pErr) return res.status(400).json({ error: pErr.message });
  if (uErr) return res.status(400).json({ error: uErr.message });

  const allOrders = orders || [];
  const allUsers = users || [];
  const paidOrders = allOrders.filter((o) =>
    ["PAID", "PACKED", "SHIPPED", "DELIVERED"].includes(o.status)
  );
  const activeOrders = allOrders.filter((o) => o.status !== "CANCELLED");

  const revenuePaise = paidOrders.reduce((sum, o) => sum + o.total_paise, 0);
  const estimatedSalesPaise = activeOrders.reduce((sum, o) => sum + o.total_paise, 0);

  return res.json({
    totalUsers: allUsers.length,
    totalOrders: allOrders.length,
    paidOrders: paidOrders.length,
    pendingOrders: allOrders.filter((o) => o.status === "PENDING").length,
    revenuePaise,
    estimatedSalesPaise,
    lowStockProducts: lowStock || [],
    dailySeries: buildDailySeries(allOrders, allUsers, 7),
  });
}

export async function listAllProducts(_req, res) {
  const { data, error } = await getAdminClient()
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ products: data || [] });
}

export async function listAllUsers(_req, res) {
  const { data, error } = await getAdminClient()
    .from("profiles")
    .select("id, username, phone_number, role, created_at")
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ users: data || [] });
}

export async function createUploadUrl(req, res) {
  const { filename = "image.webp" } = req.body || {};
  const ext = String(filename).split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "webp";
  const path = `products/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

  const { data, error } = await getAdminClient()
    .storage.from("product-images")
    .createSignedUploadUrl(path);

  if (error) return res.status(400).json({ error: error.message });

  const { data: pub } = getAdminClient()
    .storage.from("product-images")
    .getPublicUrl(path);

  return res.status(201).json({
    path,
    signedUrl: data.signedUrl,
    token: data.token,
    publicUrl: pub.publicUrl,
  });
}

export async function createProduct(req, res) {
  const {
    title,
    description = "",
    imageUrl,
    images = [],
    varieties = [],
    sizes = [],
    seller = "MoonLit",
    categorySlug,
    roomType = "desk",
    audience,
    wattage = "12W",
    colorTemp = "2700K Warm",
    material = "Anodized Aluminum & Opal Glass",
    dimensions = "24 x 14 x 38 cm",
    pricePaise,
    stock = 0,
  } = req.body || {};

  const imageList = Array.isArray(images) && images.length > 0 ? images : imageUrl ? [imageUrl] : [];
  const primaryImage = imageUrl || imageList[0] || "";
  const resolvedRoom = roomType || audience || "desk";

  if (!title || !primaryImage || !categorySlug || typeof pricePaise !== "number" || pricePaise < 0) {
    return res.status(400).json({
      error: "title, imageUrl/images, categorySlug, and non-negative numeric pricePaise are required",
    });
  }

  const { data, error } = await getAdminClient()
    .from("products")
    .insert({
      title,
      description,
      image_url: primaryImage,
      images: imageList,
      varieties: Array.isArray(varieties) ? varieties : [],
      sizes: Array.isArray(sizes) ? sizes : [],
      seller,
      category_slug: categorySlug,
      audience: resolvedRoom,
      room_type: resolvedRoom,
      wattage,
      color_temp: colorTemp,
      material,
      dimensions,
      price_paise: pricePaise,
      stock,
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.status(201).json({ product: data });
}

export async function updateProduct(req, res) {
  const {
    title,
    description,
    imageUrl,
    images,
    varieties,
    sizes,
    roomType,
    wattage,
    colorTemp,
    material,
    dimensions,
    pricePaise,
    stock,
    isActive,
  } = req.body || {};
  const { data, error } = await getAdminClient()
    .from("products")
    .update({
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(imageUrl !== undefined ? { image_url: imageUrl } : {}),
      ...(images !== undefined ? { images } : {}),
      ...(varieties !== undefined ? { varieties } : {}),
      ...(sizes !== undefined ? { sizes } : {}),
      ...(roomType !== undefined ? { room_type: roomType, audience: roomType } : {}),
      ...(wattage !== undefined ? { wattage } : {}),
      ...(colorTemp !== undefined ? { color_temp: colorTemp } : {}),
      ...(material !== undefined ? { material } : {}),
      ...(dimensions !== undefined ? { dimensions } : {}),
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
}

export async function archiveProduct(req, res) {
  const { data, error } = await getAdminClient()
    .from("products")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ archived: true, product: data });
}

export async function listAllOrders(_req, res) {
  const { data, error } = await getAdminClient()
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ orders: data || [] });
}

export async function updateOrderStatus(req, res) {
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
}
