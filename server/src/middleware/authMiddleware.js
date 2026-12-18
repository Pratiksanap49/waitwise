import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const unauthorized = (res) => res.status(401).json({
    success: false,
    message: "Authentication required"
});

const validRoles = new Set(["owner", "staff"]);

const authenticate = (req, res, next) => {
    const authorization = req.get("authorization");
    const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!bearerToken) {
        return unauthorized(res);
    }

    const token = bearerToken.trim();
    if (!token) {
        return unauthorized(res);
    }

    const secret = process.env.JWT_SECRET;
    if (!secret?.trim()) {
        return res.status(500).json({
            success: false,
            message: "Authentication is not configured"
        });
    }

    try {
        const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
        if (
            payload === null ||
            typeof payload !== "object" ||
            typeof payload.id !== "string" ||
            !mongoose.isValidObjectId(payload.id) ||
            !validRoles.has(payload.role)
        ) {
            return unauthorized(res);
        }

        req.auth = { id: payload.id, role: payload.role };
        return next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return unauthorized(res);
        }
        return next(error);
    }
};

export default authenticate;
