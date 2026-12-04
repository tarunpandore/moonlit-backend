import { Router } from "express";
import * as favorites from "../controllers/favoriteController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateUuidParam } from "../middleware/security.js";

const router = Router();
router.use(requireAuth);

router.get("/", asyncHandler(favorites.listFavorites));
router.post("/:productId", validateUuidParam("productId"), asyncHandler(favorites.addFavorite));
router.delete("/:productId", validateUuidParam("productId"), asyncHandler(favorites.removeFavorite));

export default router;
