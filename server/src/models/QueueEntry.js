import mongoose from "mongoose";

const queueEntrySchema = new mongoose.Schema(
    {
        queueId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Queue",
            required: true
        },
        businessId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Business",
            required: true
        },
        customerName: {
            type: String,
            required: true,
            trim: true
        },
        customerPhone: {
            type: String,
            required: true,
            trim: true
        },
        tokenNumber: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Token number must be an integer"
            }
        },
        sequence: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Sequence must be an integer"
            }
        },
        trackingCode: {
            type: String,
            required: true,
            unique: true
        },
        status: {
            type: String,
            enum: ["waiting", "called", "completed", "skipped", "cancelled"],
            default: "waiting"
        },
        joinedAt: {
            type: Date,
            default: Date.now
        },
        calledAt: {
            type: Date
        },
        completedAt: {
            type: Date
        }
    },
    { timestamps: true }
);

queueEntrySchema.index({ queueId: 1, tokenNumber: 1 }, { unique: true });
queueEntrySchema.index({ queueId: 1, sequence: 1 }, { unique: true });
queueEntrySchema.index({ queueId: 1, status: 1, sequence: 1 });
queueEntrySchema.index({ queueId: 1, customerPhone: 1, status: 1 });
queueEntrySchema.index(
    { queueId: 1, customerPhone: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: { $in: ["waiting", "called"] }
        }
    }
);

const QueueEntry = mongoose.models.QueueEntry || mongoose.model("QueueEntry", queueEntrySchema);

export default QueueEntry;
