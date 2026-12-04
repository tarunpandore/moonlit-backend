import { Router } from "express";
import * as users from "../controllers/userController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();
router.use(requireAuth);

router.get("/me", asyncHandler(users.getMe));
router.patch("/me", asyncHandler(users.updateMe));
router.post("/me/addresses", asyncHandler(users.addAddress));

export default router;
