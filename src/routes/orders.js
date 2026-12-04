import { Router } from "express";
import * as orders from "../controllers/orderController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateUuidParam } from "../middleware/security.js";

const router = Router();
router.use(requireAuth);

router.post("/checkout", asyncHandler(orders.checkout));
router.post("/verify-payment", asyncHandler(orders.verifyPayment));
router.get("/", asyncHandler(orders.listOrders));
router.get("/:id", validateUuidParam("id"), asyncHandler(orders.getOrder));

export default router;
