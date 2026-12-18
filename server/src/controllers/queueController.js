import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import Business from "../models/Business.js";
import Queue from "../models/Queue.js";
import QueueEntry from "../models/QueueEntry.js";
import Service from "../models/Service.js";
import User from "../models/User.js";
import getQueueDate from "../utils/queueDate.js";

const queueStatusSchema = z.object({
    status: z.enum(["open", "paused", "closed"])
}).strict();

const joinQueueSchema = z.object({
    customerName: z.string().trim().min(1).max(100),
    customerPhone: z.string().trim().min(3).max(32)
}).strict();

const sendValidationError = (res, error) => res.status(400).json({
    success: false,
    message: "Validation failed",
    errors: error.issues.map((issue) => ({
        field: issue.path.join(".") || issue.keys?.join(", ") || "body",
        message: issue.message
    }))
});

const invalidId = (res, label) => res.status(400).json({
    success: false,
    message: `Invalid ${label} ID`
});

const notFound = (res, label) => res.status(404).json({
    success: false,
    message: `${label} not found`
});

const forbidden = (res, message) => res.status(403).json({
    success: false,
    message
});

const queueNotOpen = (res) => res.status(409).json({
    success: false,
    message: "Queue is not open for new customers"
});

const serializeQueue = (queue) => ({
    id: queue._id.toString(),
    businessId: queue.businessId.toString(),
    serviceId: queue.serviceId.toString(),
    queueDate: queue.queueDate,
    status: queue.status,
    tokenPrefix: queue.tokenPrefix,
    nextTokenNumber: queue.nextTokenNumber,
    averageServiceMinutes: queue.averageServiceMinutes
});

const formatTokenNumber = (queue, tokenNumber) => `${queue.tokenPrefix}${tokenNumber}`;

const getWaitingAhead = (entry) => {
    if (entry.status !== "waiting") {
        return Promise.resolve(0);
    }

    return QueueEntry.countDocuments({
        queueId: entry.queueId,
        status: "waiting",
        sequence: { $lt: entry.sequence }
    });
};

const findOwnedQueue = async (queueId, userId, res) => {
    const queue = await Queue.findById(queueId);
    if (!queue) {
        notFound(res, "Queue");
        return null;
    }

    const business = await Business.findById(queue.businessId);
    if (!business) {
        notFound(res, "Business");
        return null;
    }

    if (business.ownerId.toString() !== userId) {
        forbidden(res, "You do not own this queue");
        return null;
    }

    return queue;
};

const canManageBusiness = async (business, auth) => {
    if (business.ownerId.toString() === auth.id) {
        return true;
    }
    if (auth.role !== "staff") {
        return false;
    }

    const user = await User.findById(auth.id).select("role businessId");
    return user?.role === "staff" && user.businessId?.toString() === business._id.toString();
};

const findManageableQueue = async (queueId, auth, res) => {
    const queue = await Queue.findById(queueId);
    if (!queue) {
        notFound(res, "Queue");
        return null;
    }

    const business = await Business.findById(queue.businessId);
    if (!business) {
        notFound(res, "Business");
        return null;
    }

    if (!await canManageBusiness(business, auth)) {
        forbidden(res, "You do not belong to this business");
        return null;
    }

    return { queue, business };
};

const findManageableEntry = async (entryId, auth, res) => {
    const entry = await QueueEntry.findById(entryId);
    if (!entry) {
        notFound(res, "Queue entry");
        return null;
    }

    const queue = await Queue.findById(entry.queueId);
    if (!queue) {
        notFound(res, "Queue");
        return null;
    }

    const business = await Business.findById(queue.businessId);
    if (!business) {
        notFound(res, "Business");
        return null;
    }

    if (!await canManageBusiness(business, auth)) {
        forbidden(res, "You do not belong to this business");
        return null;
    }

    return { entry, queue };
};

const respondWithCreatedOrExistingQueue = (res, queue, created) => res
    .status(created ? 201 : 200)
    .json({
        success: true,
        queue: serializeQueue(queue)
    });

export const openQueue = async (req, res) => {
    const { businessId, serviceId } = req.params;
    if (!mongoose.isValidObjectId(businessId)) {
        return invalidId(res, "business");
    }
    if (!mongoose.isValidObjectId(serviceId)) {
        return invalidId(res, "service");
    }

    const business = await Business.findById(businessId);
    if (!business) {
        return notFound(res, "Business");
    }
    if (business.ownerId.toString() !== req.auth.id) {
        return forbidden(res, "You do not own this business");
    }
    if (!business.isActive) {
        return forbidden(res, "Cannot open a queue for an inactive business");
    }

    const service = await Service.findOne({ _id: serviceId, businessId });
    if (!service) {
        return notFound(res, "Service");
    }
    if (!service.isActive) {
        return forbidden(res, "Cannot open a queue for an inactive service");
    }

    const queueDate = getQueueDate(new Date(), business.timezone);
    const queueKey = { businessId, serviceId, queueDate };
    const existingQueue = await Queue.findOne(queueKey);
    if (existingQueue) {
        return respondWithCreatedOrExistingQueue(res, existingQueue, false);
    }

    try {
        const queue = await Queue.create({
            ...queueKey,
            averageServiceMinutes: service.averageServiceMinutes
        });
        return respondWithCreatedOrExistingQueue(res, queue, true);
    } catch (error) {
        if (error?.code === 11000) {
            const existing = await Queue.findOne(queueKey);
            if (existing) {
                return respondWithCreatedOrExistingQueue(res, existing, false);
            }
        }
        throw error;
    }
};

export const listBusinessQueues = async (req, res) => {
    const { businessId } = req.params;
    if (!mongoose.isValidObjectId(businessId)) {
        return invalidId(res, "business");
    }

    const business = await Business.findById(businessId);
    if (!business) {
        return notFound(res, "Business");
    }
    if (!await canManageBusiness(business, req.auth)) {
        return forbidden(res, "You do not belong to this business");
    }

    const queueDate = getQueueDate(new Date(), business.timezone);
    const queues = await Queue.find({ businessId, queueDate });
    return res.status(200).json({
        success: true,
        queueDate,
        queues: queues.map(serializeQueue)
    });
};

export const getPublicServiceQueue = async (req, res) => {
    const { businessId, serviceId } = req.params;
    if (!mongoose.isValidObjectId(businessId)) {
        return invalidId(res, "business");
    }
    if (!mongoose.isValidObjectId(serviceId)) {
        return invalidId(res, "service");
    }

    const business = await Business.findOne({ _id: businessId, isActive: true });
    if (!business) {
        return notFound(res, "Business");
    }

    const service = await Service.findOne({
        _id: serviceId,
        businessId: business._id,
        isActive: true
    });
    if (!service) {
        return notFound(res, "Service");
    }

    const queueDate = getQueueDate(new Date(), business.timezone);
    const queue = await Queue.findOne({
        businessId: business._id,
        serviceId: service._id,
        queueDate
    });
    return res.status(200).json({
        success: true,
        queue: queue ? {
            id: queue._id.toString(),
            queueDate: queue.queueDate,
            status: queue.status
        } : null
    });
};

export const updateQueueStatus = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue");
    }

    const parsed = queueStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const queue = await findOwnedQueue(req.params.id, req.auth.id, res);
    if (!queue) {
        return;
    }

    queue.status = parsed.data.status;
    await queue.save();
    return res.status(200).json({
        success: true,
        queue: serializeQueue(queue)
    });
};

export const getPublicQueue = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue");
    }

    const queue = await Queue.findById(req.params.id);
    if (!queue) {
        return notFound(res, "Queue");
    }

    const [business, service, waitingCount] = await Promise.all([
        Business.findById(queue.businessId),
        Service.findById(queue.serviceId),
        QueueEntry.countDocuments({ queueId: queue._id, status: "waiting" })
    ]);
    if (!business || !service) {
        return notFound(res, "Queue");
    }

    return res.status(200).json({
        success: true,
        queue: {
            queueDate: queue.queueDate,
            status: queue.status,
            tokenPrefix: queue.tokenPrefix,
            averageServiceMinutes: queue.averageServiceMinutes,
            waitingCount,
            businessName: business.name,
            serviceName: service.name
        }
    });
};

export const joinQueue = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue");
    }

    const parsed = joinQueueSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const queue = await Queue.findById(req.params.id);
    if (!queue) {
        return notFound(res, "Queue");
    }
    if (queue.status !== "open") {
        return queueNotOpen(res);
    }

    const duplicateEntry = await QueueEntry.findOne({
        queueId: queue._id,
        customerPhone: parsed.data.customerPhone,
        status: { $in: ["waiting", "called"] }
    });
    if (duplicateEntry) {
        return res.status(409).json({
            success: false,
            message: "This phone number already has an active entry in the queue"
        });
    }

    const allocation = await Queue.findOneAndUpdate(
        { _id: queue._id, status: "open" },
        { $inc: { nextTokenNumber: 1 } },
        { returnDocument: "before" }
    );
    if (!allocation) {
        return queueNotOpen(res);
    }

    const tokenNumber = allocation.nextTokenNumber;
    const trackingCode = randomBytes(32).toString("base64url");
    let entry;
    try {
        entry = await QueueEntry.create({
            queueId: allocation._id,
            businessId: allocation.businessId,
            customerName: parsed.data.customerName,
            customerPhone: parsed.data.customerPhone,
            tokenNumber,
            sequence: tokenNumber,
            trackingCode
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An active entry already exists for this phone number or token"
            });
        }
        throw error;
    }

    const waitingAhead = await getWaitingAhead(entry);
    return res.status(201).json({
        success: true,
        entry: {
            tokenNumber: formatTokenNumber(allocation, entry.tokenNumber),
            trackingCode: entry.trackingCode,
            status: entry.status,
            position: waitingAhead + 1,
            approximateEtaMinutes: waitingAhead * allocation.averageServiceMinutes,
            etaIsApproximate: true
        }
    });
};

export const trackQueueEntry = async (req, res) => {
    const trackingCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
    const parsedCode = trackingCodeSchema.safeParse(req.params.code);
    if (!parsedCode.success) {
        return sendValidationError(res, parsedCode.error);
    }

    const entry = await QueueEntry.findOne({ trackingCode: parsedCode.data });
    if (!entry) {
        return notFound(res, "Queue entry");
    }

    const queue = await Queue.findById(entry.queueId);
    if (!queue) {
        return notFound(res, "Queue entry");
    }

    const waitingAhead = await getWaitingAhead(entry);
    return res.status(200).json({
        success: true,
        tracking: {
            tokenNumber: formatTokenNumber(queue, entry.tokenNumber),
            status: entry.status,
            position: entry.status === "waiting" ? waitingAhead + 1 : null,
            approximateEtaMinutes: entry.status === "waiting"
                ? waitingAhead * queue.averageServiceMinutes
                : null,
            etaIsApproximate: true
        }
    });
};

export const callNextCustomer = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue");
    }

    const found = await findManageableQueue(req.params.id, req.auth, res);
    if (!found) {
        return;
    }

    const entry = await QueueEntry.findOneAndUpdate(
        { queueId: found.queue._id, status: "waiting" },
        { $set: { status: "called", calledAt: new Date() } },
        { sort: { sequence: 1 }, returnDocument: "after" }
    );
    if (!entry) {
        return res.status(404).json({
            success: false,
            message: "No waiting customers"
        });
    }

    return res.status(200).json({
        success: true,
        entry: {
            id: entry._id.toString(),
            customerName: entry.customerName,
            tokenNumber: formatTokenNumber(found.queue, entry.tokenNumber),
            status: entry.status,
            joinedAt: entry.joinedAt,
            calledAt: entry.calledAt
        }
    });
};

const serializeManagedEntry = (entry, queue) => ({
    id: entry._id.toString(),
    customerName: entry.customerName,
    tokenNumber: formatTokenNumber(queue, entry.tokenNumber),
    status: entry.status,
    joinedAt: entry.joinedAt,
    calledAt: entry.calledAt ?? null,
    completedAt: entry.completedAt ?? null
});

export const listQueueEntries = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue");
    }

    const found = await findManageableQueue(req.params.id, req.auth, res);
    if (!found) {
        return;
    }

    const entries = await QueueEntry.find({ queueId: found.queue._id })
        .select("customerName tokenNumber status joinedAt calledAt sequence")
        .sort({ sequence: 1 });
    return res.status(200).json({
        success: true,
        entries: entries.map((entry) => serializeManagedEntry(entry, found.queue))
    });
};

export const completeQueueEntry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue entry");
    }

    const found = await findManageableEntry(req.params.id, req.auth, res);
    if (!found) {
        return;
    }

    const entry = await QueueEntry.findOneAndUpdate(
        { _id: found.entry._id, status: "called" },
        { $set: { status: "completed", completedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (!entry) {
        return res.status(409).json({
            success: false,
            message: "Only called queue entries can be completed"
        });
    }

    return res.status(200).json({
        success: true,
        entry: serializeManagedEntry(entry, found.queue)
    });
};

export const skipQueueEntry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "queue entry");
    }

    const found = await findManageableEntry(req.params.id, req.auth, res);
    if (!found) {
        return;
    }

    const entry = await QueueEntry.findOneAndUpdate(
        { _id: found.entry._id, status: { $in: ["waiting", "called"] } },
        { $set: { status: "skipped" } },
        { returnDocument: "after" }
    );
    if (!entry) {
        return res.status(409).json({
            success: false,
            message: "Only waiting or called queue entries can be skipped"
        });
    }

    return res.status(200).json({
        success: true,
        entry: serializeManagedEntry(entry, found.queue)
    });
};
