import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const isPasswordWithinBcryptLimit = (password) =>
    Buffer.byteLength(password, "utf8") <= 72;
const registrationSchema = z.object({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: z.string()
        .min(8)
        .refine(isPasswordWithinBcryptLimit, "Password must not exceed 72 UTF-8 bytes")
}).strict();
const loginSchema = z.object({
    email: emailSchema,
    password: z.string()
        .min(1)
        .refine(isPasswordWithinBcryptLimit, "Password must not exceed 72 UTF-8 bytes")
}).strict();

const sendValidationError = (res, error) => {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.issues.map((issue) => ({
            field: issue.path.join(".") || issue.keys?.join(", ") || "body",
            message: issue.message
        }))
    });
};

const safeUser = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    businessId: user.businessId?.toString() ?? null
});

export const register = async (req, res) => {
    const parsed = registrationSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const { name, email, password } = parsed.data;
    if (await User.findOne({ email })) {
        return res.status(409).json({
            success: false,
            message: "Email already registered"
        });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    let user;
    try {
        user = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "owner"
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

    return res.status(201).json({
        success: true,
        user: safeUser(user)
    });
};

export const login = async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return sendValidationError(res, parsed.error);
    }

    const secret = process.env.JWT_SECRET;
    if (!secret?.trim()) {
        return res.status(500).json({
            success: false,
            message: "Authentication is not configured"
        });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email });
    const passwordMatches = user?.password
        ? await bcrypt.compare(password, user.password)
        : false;

    if (!passwordMatches) {
        return res.status(401).json({
            success: false,
            message: "Invalid email or password"
        });
    }

    const token = jwt.sign(
        { id: user._id.toString(), role: user.role },
        secret,
        { expiresIn: "1d", algorithm: "HS256" }
    );

    return res.status(200).json({
        success: true,
        token,
        user: safeUser(user)
    });
};

export const getCurrentUser = async (req, res) => {
    const user = await User.findById(req.auth.id)
        .select("name email role businessId");

    if (!user) {
        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    return res.status(200).json({
        success: true,
        user: safeUser(user)
    });
};
