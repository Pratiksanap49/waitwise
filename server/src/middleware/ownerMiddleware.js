const requireOwner = (req, res, next) => {
    if (req.auth.role !== "owner") {
        return res.status(403).json({
            success: false,
            message: "Owner access required"
        });
    }

    return next();
};

export default requireOwner;
