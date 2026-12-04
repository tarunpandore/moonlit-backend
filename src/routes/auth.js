import { Router } from "express";
import * as auth from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { authLimiter } from "../middleware/security.js";

const router = Router();
router.use(authLimiter);

router.post("/register", asyncHandler(auth.register));
router.post("/login", asyncHandler(auth.login));
router.post("/google", asyncHandler(auth.googleLogin));
router.post("/refresh", asyncHandler(auth.refresh));
router.post("/logout", requireAuth, asyncHandler(auth.logout));
router.post("/forgot-password", asyncHandler(auth.forgotPassword));
router.post("/reset-password", requireAuth, asyncHandler(auth.resetPassword));

export default router;
