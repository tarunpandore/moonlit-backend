import { Router } from "express";
import * as cart from "../controllers/cartController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateUuidParam } from "../middleware/security.js";

const router = Router();
router.use(requireAuth);

router.get("/", asyncHandler(cart.getCart));
router.post("/items", asyncHandler(cart.addCartItem));
router.patch("/items/:productId", validateUuidParam("productId"), asyncHandler(cart.updateCartItem));
router.delete("/items/:productId", validateUuidParam("productId"), asyncHandler(cart.removeCartItem));

export default router;
