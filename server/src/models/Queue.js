import mongoose from "mongoose";

const queueSchema = new mongoose.Schema(
    {
        businessId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Business",
            required: true
        },
        serviceId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true
        },
        queueDate: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        },
        status: {
            type: String,
            enum: ["open", "paused", "closed"],
            default: "open"
        },
        tokenPrefix: {
            type: String,
            trim: true,
            default: "A",
            minlength: 1
        },
        nextTokenNumber: {
            type: Number,
            min: 1,
            default: 1,
            validate: {
                validator: Number.isInteger,
                message: "Next token number must be an integer"
            }
        },
        averageServiceMinutes: {
            type: Number,
            required: true,
            validate: {
                validator: (value) => value > 0,
                message: "Average service minutes must be greater than zero"
            }
        }
    },
    { timestamps: true }
);

queueSchema.index(
    { businessId: 1, serviceId: 1, queueDate: 1 },
    { unique: true }
);

const Queue = mongoose.models.Queue || mongoose.model("Queue", queueSchema);

export default Queue;
