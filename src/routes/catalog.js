import { Router } from "express";
import * as catalog from "../controllers/catalogController.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateUuidParam } from "../middleware/security.js";

const router = Router();

router.get("/categories", asyncHandler(catalog.listCategories));
router.get("/products", asyncHandler(catalog.listProducts));
router.get("/products/:id", validateUuidParam("id"), asyncHandler(catalog.getProduct));

export default router;
