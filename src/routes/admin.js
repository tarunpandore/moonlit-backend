import { Router } from "express";
import * as admin from "../controllers/adminController.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateUuidParam } from "../middleware/security.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/analytics", asyncHandler(admin.getAnalytics));
router.get("/users", asyncHandler(admin.listAllUsers));
router.get("/products", asyncHandler(admin.listAllProducts));
router.post("/products/upload-url", asyncHandler(admin.createUploadUrl));
router.post("/products", asyncHandler(admin.createProduct));
router.patch("/products/:id", validateUuidParam("id"), asyncHandler(admin.updateProduct));
router.delete("/products/:id", validateUuidParam("id"), asyncHandler(admin.archiveProduct));
router.get("/orders", asyncHandler(admin.listAllOrders));
router.patch("/orders/:id/status", validateUuidParam("id"), asyncHandler(admin.updateOrderStatus));

export default router;
