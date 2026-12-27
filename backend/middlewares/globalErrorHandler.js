function globalErrorHandler(err, req, res, next) {
    console.error("❌ Error caught by global handler:", err);

    if (res.headersSent) return next(err);

    // Detected by name so it works with the custom client output path
    if (err?.name === "PrismaClientKnownRequestError") {
        if (err.code === "P2002") {
            return res.status(409).json({ message: "That value is already taken" });
        }
        if (err.code === "P2025") {
            return res.status(404).json({ message: "Record not found" });
        }
    }

    return res.status(err.status || 500).json({
        message:
            process.env.NODE_ENV === "production"
                ? "Internal server error"
                : err.message || "Internal server error",
    });
}

module.exports = globalErrorHandler;