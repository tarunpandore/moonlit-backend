import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import app from "../src/app.js";
import { verifyRazorpaySignature } from "../src/routes/orders.js";

test("GET /health returns 200 ok", async () => {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.service, "moonlit-backend");
  } finally {
    server.close();
  }
});

test("Protected routes reject requests without Bearer token", async () => {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    for (const path of ["/api/v1/cart", "/api/v1/orders", "/api/v1/admin/analytics"]) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(res.status, 401);
    }
  } finally {
    server.close();
  }
});

test("verifyRazorpaySignature validates HMAC-SHA256 signature", () => {
  const secret = "test_secret_123";
  const orderId = "order_123";
  const paymentId = "pay_456";
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: sig, secret }),
    true
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: "bad_sig", secret }),
    false
  );
});
