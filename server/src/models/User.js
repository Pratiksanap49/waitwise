import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String
        },
        role: {
            type: String,
            enum: ["owner", "staff"],
            default: "owner"
        },
        businessId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Business"
        }
    },
    { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
