import { Router } from "express";
import {
    deleteService,
    updateService
} from "../controllers/serviceController.js";
import authenticate from "../middleware/authMiddleware.js";
import requireOwner from "../middleware/ownerMiddleware.js";

const router = Router();

router.patch("/:id", authenticate, requireOwner, updateService);
router.delete("/:id", authenticate, requireOwner, deleteService);

export default router;
