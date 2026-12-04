import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import app from "../src/app.js";
import { verifyRazorpaySignature } from "../src/controllers/orderController.js";
import { isValidUuid, parseCorsOrigin } from "../src/middleware/security.js";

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
    for (const path of [
      "/api/v1/users/me",
      "/api/v1/favorites",
      "/api/v1/cart",
      "/api/v1/orders",
      "/api/v1/admin/analytics",
    ]) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(res.status, 401);
    }
  } finally {
    server.close();
  }
});

test("Invalid UUID param returns 400 and unknown route returns 404", async () => {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const badId = await fetch(`http://127.0.0.1:${port}/api/v1/products/not-a-uuid`);
    assert.equal(badId.status, 400);

    const missing = await fetch(`http://127.0.0.1:${port}/api/v1/does-not-exist`);
    assert.equal(missing.status, 404);
  } finally {
    server.close();
  }
});

test("verifyRazorpaySignature uses timing-safe HMAC-SHA256", () => {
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
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: sig, secret: "" }),
    false
  );
});

test("isValidUuid and parseCorsOrigin validate inputs", () => {
  assert.equal(isValidUuid("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isValidUuid("12345"), false);
  assert.equal(parseCorsOrigin("*"), "*");
  assert.equal(typeof parseCorsOrigin("https://admin.example.com"), "function");
});
