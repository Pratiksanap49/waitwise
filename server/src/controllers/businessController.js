import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import Business from "../models/Business.js";
import User from "../models/User.js";

const timezoneSchema = z.string().trim().min(1).max(100).refine((timezone) => {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: timezone });
        return true;
    } catch {
        return false;
    }
}, "Invalid timezone");

const businessFields = {
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(2000),
    category: z.string().trim().min(1).max(100),
    address: z.string().trim().max(500),
    timezone: timezoneSchema,
    isActive: z.boolean()
};

const createBusinessSchema = z.object({
    name: businessFields.name,
    description: businessFields.description.optional(),
    category: businessFields.category,
    address: businessFields.address.optional(),
    timezone: timezoneSchema.optional()
}).strict();

const updateBusinessSchema = z.object({
    name: businessFields.name.optional(),
    description: businessFields.description.optional(),
    category: businessFields.category.optional(),
    address: businessFields.address.optional(),
    timezone: timezoneSchema.optional(),
    isActive: businessFields.isActive.optional()
}).strict().refine((data) => Object.keys(data).length > 0, "Provide at least one field to update");
const createStaffSchema = z.object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z.string()
        .min(8)
        .refine(
            (password) => Buffer.byteLength(password, "utf8") <= 72,
            "Password must not exceed 72 UTF-8 bytes"
        )
}).strict();

const sendValidationError = (res, error) => res.status(400).json({
    success: false,
    message: "Validation failed",
    errors: error.issues.map((issue) => ({
        field: issue.path.join(".") || issue.keys?.join(", ") || "body",
        message: issue.message
    }))
});

const invalidId = (res) => res.status(400).json({
    success: false,
    message: "Invalid business ID"
});

const notFound = (res) => res.status(404).json({
    success: false,
    message: "Business not found"
});

const duplicateBusiness = (res) => res.status(409).json({
    success: false,
    message: "A business already exists for this owner"
});

const serializeBusiness = (business) => ({
    id: business._id.toString(),
    name: business.name,
    description: business.description,
    category: business.category,
    address: business.address,
    timezone: business.timezone,
    isActive: business.isActive
});

const serializeStaffMember = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email
});

const findBusinessOwnedBy = async (businessId, ownerId, res) => {
    if (!mongoose.isValidObjectId(businessId)) {
        invalidId(res);
        return null;
    }

    const business = await Business.findById(businessId);
    if (!business) {
        notFound(res);
        return null;
    }
    if (business.ownerId.toString() !== ownerId) {
        res.status(403).json({
            success: false,
            message: "You do not own this business"
        });
        return null;
    }

    return business;
};

export const createBusiness = async (req, res) => {
    const parsed = createBusinessSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    if (await Business.findOne({ ownerId: req.auth.id })) {
        return duplicateBusiness(res);
    }

    try {
        const business = await Business.create({
            ...parsed.data,
            ownerId: req.auth.id
        });
        return res.status(201).json({
            success: true,
            business: serializeBusiness(business)
        });
    } catch (error) {
        if (error?.code === 11000) {
            return duplicateBusiness(res);
        }
        throw error;
    }
};

export const listBusinesses = async (req, res) => {
    const businesses = await Business.find({ isActive: true });
    return res.status(200).json({
        success: true,
        businesses: businesses.map(serializeBusiness)
    });
};

export const getMyBusiness = async (req, res) => {
    const business = await Business.findOne({ ownerId: req.auth.id });
    return res.status(200).json({
        success: true,
        business: business ? serializeBusiness(business) : null
    });
};

export const getBusiness = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res);
    }

    const business = await Business.findOne({
        _id: req.params.id,
        isActive: true
    });
    if (!business) {
        return notFound(res);
    }

    return res.status(200).json({
        success: true,
        business: serializeBusiness(business)
    });
};

export const updateBusiness = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return invalidId(res);
    }

    const parsed = updateBusinessSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const business = await Business.findById(req.params.id);
    if (!business) {
        return notFound(res);
    }

    if (business.ownerId.toString() !== req.auth.id) {
        return res.status(403).json({
            success: false,
            message: "You do not own this business"
        });
    }

    Object.assign(business, parsed.data);
    try {
        await business.save();
    } catch (error) {
        if (error?.code === 11000) {
            return duplicateBusiness(res);
        }
        throw error;
    }

    return res.status(200).json({
        success: true,
        business: serializeBusiness(business)
    });
};

export const createStaffMember = async (req, res) => {
    const parsed = createStaffSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const business = await findBusinessOwnedBy(req.params.businessId, req.auth.id, res);
    if (!business) {
        return;
    }

    const { name, email, password } = parsed.data;
    if (await User.findOne({ email })) {
        return res.status(409).json({
            success: false,
            message: "Email already registered"
        });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    try {
        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "staff",
            businessId: business._id
        });
        return res.status(201).json({
            success: true,
            staff: serializeStaffMember(user)
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }
        throw error;
    }
};

export const listStaffMembers = async (req, res) => {
    const business = await findBusinessOwnedBy(req.params.businessId, req.auth.id, res);
    if (!business) {
        return;
    }

    const staff = await User.find({
        businessId: business._id,
        role: "staff"
    }).select("name email");

    return res.status(200).json({
        success: true,
        staff: staff.map(serializeStaffMember)
    });
};
