const { rateLimit } = require("express-rate-limit");

const limitarIngreso = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,

    handler(req, res) {
        const mensaje = "Demasiados intentos de ingreso.";

        if (req.originalUrl.startsWith("/api/")) {
            return res.status(429).json({
                error: mensaje
            });
        }

        return res.status(429).render("no-encontrado", {
            titulo: "Demasiados intentos",
            mensaje
        });
    }
});

module.exports = { limitarIngreso };