import mongoose from "mongoose";
import { z } from "zod";
import Business from "../models/Business.js";
import Service from "../models/Service.js";

const serviceFields = {
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(2000),
    averageServiceMinutes: z.number().positive(),
    isActive: z.boolean()
};

const createServiceSchema = z.object({
    name: serviceFields.name,
    description: serviceFields.description.optional(),
    averageServiceMinutes: serviceFields.averageServiceMinutes
}).strict();

const updateServiceSchema = z.object({
    name: serviceFields.name.optional(),
    description: serviceFields.description.optional(),
    averageServiceMinutes: serviceFields.averageServiceMinutes.optional(),
    isActive: serviceFields.isActive.optional()
}).strict().refine((data) => Object.keys(data).length > 0, "Provide at least one field to update");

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

const duplicateService = (res) => res.status(409).json({
    success: false,
    message: "A service with this name already exists for this business"
});

const serializeService = (service) => ({
    id: service._id.toString(),
    businessId: service.businessId.toString(),
    name: service.name,
    description: service.description,
    averageServiceMinutes: service.averageServiceMinutes,
    isActive: service.isActive
});

const findDuplicateService = async (businessId, name, exceptId) => {
    const filter = {
        businessId,
        name
    };
    if (exceptId) {
        filter._id = { $ne: exceptId };
    }

    return Service.findOne(filter).collation({ locale: "en", strength: 2 });
};

const findOwnedService = async (serviceId, userId, res) => {
    const service = await Service.findById(serviceId);
    if (!service) {
        notFound(res, "Service");
        return null;
    }

    const business = await Business.findById(service.businessId);
    if (!business) {
        notFound(res, "Business");
        return null;
    }

    if (business.ownerId.toString() !== userId) {
        res.status(403).json({
            success: false,
            message: "You do not own this service"
        });
        return null;
    }

    return service;
};

export const createService = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.businessId)) {
        return invalidId(res, "business");
    }

    const parsed = createServiceSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const business = await Business.findById(req.params.businessId);
    if (!business) {
        return notFound(res, "Business");
    }
    if (business.ownerId.toString() !== req.auth.id) {
        return res.status(403).json({
            success: false,
            message: "You do not own this business"
        });
    }
    if (!business.isActive) {
        return res.status(403).json({
            success: false,
            message: "Cannot create services for an inactive business"
        });
    }

    if (await findDuplicateService(business._id, parsed.data.name)) {
        return duplicateService(res);
    }

    try {
        const service = await Service.create({
            ...parsed.data,
            businessId: business._id
        });
        return res.status(201).json({
            success: true,
            service: serializeService(service)
        });
    } catch (error) {
        if (error?.code === 11000) {
            return duplicateService(res);
        }
        throw error;
    }
};

export const listServices = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.businessId)) {
        return invalidId(res, "business");
    }

    const business = await Business.findOne({
        _id: req.params.businessId,
        isActive: true
    });
    if (!business) {
        return notFound(res, "Business");
    }

    const services = await Service.find({
        businessId: business._id,
        isActive: true
    });
    return res.status(200).json({
        success: true,
        services: services.map(serializeService)
    });
};

export const updateService = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "service");
    }

    const parsed = updateServiceSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const service = await findOwnedService(req.params.id, req.auth.id, res);
    if (!service) {
        return;
    }

    const updatedName = parsed.data.name ?? service.name;
    const willBeActive = parsed.data.isActive ?? service.isActive;
    if (willBeActive && (parsed.data.name !== undefined || parsed.data.isActive === true)) {
        if (await findDuplicateService(service.businessId, updatedName, service._id)) {
            return duplicateService(res);
        }
    }

    Object.assign(service, parsed.data);
    try {
        await service.save();
    } catch (error) {
        if (error?.code === 11000) {
            return duplicateService(res);
        }
        throw error;
    }

    return res.status(200).json({
        success: true,
        service: serializeService(service)
    });
};

export const deleteService = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res, "service");
    }

    const service = await findOwnedService(req.params.id, req.auth.id, res);
    if (!service) {
        return;
    }

    service.isActive = false;
    await service.save();

    return res.status(200).json({
        success: true,
        service: serializeService(service)
    });
};
