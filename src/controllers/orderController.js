import crypto from "node:crypto";
import { getAdminClient } from "../config/supabase.js";

export function verifyRazorpaySignature({ orderId, paymentId, signature, secret }) {
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const signatureBuf = Buffer.from(String(signature), "utf8");
  if (expectedBuf.length !== signatureBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

export async function checkout(req, res) {
  const { shippingAddress, idempotencyKey } = req.body || {};
  if (!shippingAddress || typeof shippingAddress !== "object") {
    return res.status(400).json({ error: "shippingAddress object is required" });
  }

  const admin = getAdminClient();

  if (idempotencyKey) {
    const { data: existingOrder } = await admin
      .from("orders")
      .select("*")
      .eq("idempotency_key", idempotencyKey)
      .eq("user_id", req.user.id)
      .maybeSingle();
    if (existingOrder) {
      return res.json({ order: existingOrder, idempotentReplay: true });
    }
  }

  const { data: cartItems, error: cartErr } = await admin
    .from("cart_items")
    .select("product_id, quantity, size, products(id, title, image_url, price_paise, stock)")
    .eq("user_id", req.user.id);

  if (cartErr) return res.status(400).json({ error: cartErr.message });
  if (!cartItems || cartItems.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  for (const item of cartItems) {
    if (!item.products || item.products.stock < item.quantity) {
      return res.status(409).json({
        error: `Insufficient stock for ${item.products?.title || item.product_id}`,
      });
    }
  }

  const totalPaise = cartItems.reduce(
    (sum, item) => sum + item.products.price_paise * item.quantity,
    0
  );

  const razorpayOrderId = `order_moonlit_${crypto.randomBytes(8).toString("hex")}`;

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .insert({
      user_id: req.user.id,
      status: "PENDING",
      total_paise: totalPaise,
      shipping_address: shippingAddress,
      razorpay_order_id: razorpayOrderId,
      idempotency_key: idempotencyKey || null,
    })
    .select()
    .single();

  if (orderErr) return res.status(400).json({ error: orderErr.message });

  const orderItemsPayload = cartItems.map((item) => ({
    order_id: order.id,
    product_id: item.product_id,
    product_title: item.products.title,
    product_image: item.products.image_url,
    size: item.size,
    quantity: item.quantity,
    unit_price_paise: item.products.price_paise,
  }));

  const { error: oiErr } = await admin.from("order_items").insert(orderItemsPayload);
  if (oiErr) return res.status(400).json({ error: oiErr.message });

  return res.status(201).json({ order, razorpayOrderId, amountPaise: totalPaise });
}

export async function verifyPayment(req, res) {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body || {};
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return res.status(400).json({
      error: "razorpayOrderId, razorpayPaymentId, and razorpaySignature are required",
    });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET || "";
  if (
    !verifyRazorpaySignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
      secret,
    })
  ) {
    return res.status(400).json({ error: "Invalid payment signature" });
  }

  const admin = getAdminClient();
  const { data: order, error: findErr } = await admin
    .from("orders")
    .select("*, order_items(*)")
    .eq("razorpay_order_id", razorpayOrderId)
    .eq("user_id", req.user.id)
    .single();

  if (findErr || !order) return res.status(404).json({ error: "Order not found" });
  if (order.status === "PAID") return res.json({ order, alreadyVerified: true });

  for (const item of order.order_items) {
    const { data: product } = await admin
      .from("products")
      .select("stock")
      .eq("id", item.product_id)
      .single();
    if (product) {
      await admin
        .from("products")
        .update({ stock: Math.max(0, product.stock - item.quantity) })
        .eq("id", item.product_id);
    }
  }

  const { data: updated, error: updErr } = await admin
    .from("orders")
    .update({
      status: "PAID",
      razorpay_payment_id: razorpayPaymentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .select()
    .single();

  if (updErr) return res.status(400).json({ error: updErr.message });

  await admin.from("cart_items").delete().eq("user_id", req.user.id);
  return res.json({ order: updated });
}

export async function listOrders(req, res) {
  const { data, error } = await req.supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("user_id", req.user.id)
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ orders: data || [] });
}

export async function getOrder(req, res) {
  const { data, error } = await req.supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", req.params.id)
    .eq("user_id", req.user.id)
    .single();

  if (error) return res.status(404).json({ error: "Order not found" });
  return res.json({ order: data });
}
