import { Router } from "express";
import {
    createBusiness,
    createStaffMember,
    getBusiness,
    getMyBusiness,
    listBusinesses,
    listStaffMembers,
    updateBusiness
} from "../controllers/businessController.js";
import {
    createService,
    listServices
} from "../controllers/serviceController.js";
import authenticate from "../middleware/authMiddleware.js";
import requireOwner from "../middleware/ownerMiddleware.js";

const router = Router();

router.post("/", authenticate, requireOwner, createBusiness);
router.get("/", listBusinesses);
router.get("/mine", authenticate, requireOwner, getMyBusiness);
router.post("/:businessId/staff", authenticate, requireOwner, createStaffMember);
router.get("/:businessId/staff", authenticate, requireOwner, listStaffMembers);
router.post("/:businessId/services", authenticate, requireOwner, createService);
router.get("/:businessId/services", listServices);
router.get("/:id", getBusiness);
router.patch("/:id", authenticate, requireOwner, updateBusiness);

export default router;
