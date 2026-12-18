import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import businessRoutes from "./routes/businessRoutes.js";
import queueRoutes from "./routes/queueRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "WaitWise API is running"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/businesses", businessRoutes);
app.use("/api", queueRoutes);
app.use("/api/services", serviceRoutes);

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    console.error("Unhandled request error:", error?.message ?? "Unknown error");
    const status = error?.status === 400 ? 400 : 500;
    res.status(status).json({
        success: false,
        message: status === 400 ? "Invalid request body" : "Internal server error"
    });
});

export default app;