import { Router } from "express";
import {
    callNextCustomer,
    completeQueueEntry,
    getPublicQueue,
    getPublicServiceQueue,
    joinQueue,
    listQueueEntries,
    listBusinessQueues,
    openQueue,
    skipQueueEntry,
    trackQueueEntry,
    updateQueueStatus
} from "../controllers/queueController.js";
import authenticate from "../middleware/authMiddleware.js";
import requireOwner from "../middleware/ownerMiddleware.js";

const router = Router();

router.post(
    "/businesses/:businessId/services/:serviceId/queue",
    authenticate,
    requireOwner,
    openQueue
);
router.get(
    "/businesses/:businessId/services/:serviceId/queue",
    getPublicServiceQueue
);
router.get(
    "/businesses/:businessId/queues",
    authenticate,
    listBusinessQueues
);
router.patch("/queues/:id/status", authenticate, requireOwner, updateQueueStatus);
router.post("/queues/:id/next", authenticate, callNextCustomer);
router.get("/queues/:id/entries", authenticate, listQueueEntries);
router.get("/queues/:id", getPublicQueue);
router.post("/queues/:id/join", joinQueue);
router.get("/queue-entries/track/:code", trackQueueEntry);
router.patch("/queue-entries/:id/complete", authenticate, completeQueueEntry);
router.patch("/queue-entries/:id/skip", authenticate, skipQueueEntry);

export default router;
