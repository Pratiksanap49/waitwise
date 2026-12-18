import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
    {
        businessId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Business",
            required: true
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true
        },
        averageServiceMinutes: {
            type: Number,
            required: true,
            validate: {
                validator: (value) => value > 0,
                message: "Average service minutes must be greater than zero"
            }
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

serviceSchema.index(
    { businessId: 1, name: 1 },
    {
        unique: true,
        collation: { locale: "en", strength: 2 }
    }
);

const Service = mongoose.models.Service || mongoose.model("Service", serviceSchema);

export default Service;
