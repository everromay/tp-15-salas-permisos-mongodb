const { Buffer } = require("node:buffer");
const { randomBytes, timingSafeEqual } = require("node:crypto");

function protegerFormularios(req, res, next) {
    if (!req.session.csrfToken) {
        req.session.csrfToken = randomBytes(32).toString("hex");
    }

    res.locals.csrfToken = req.session.csrfToken;

    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        return next();
    }

    const esApi = req.path.startsWith("/api/");

    const recibido = esApi
        ? req.get("X-CSRF-Token")
        : req.body?._csrf;

    const formatoValido =
        typeof recibido === "string" &&
        /^[a-f0-9]{64}$/.test(recibido);

    const coincide =
        formatoValido &&
        timingSafeEqual(
            Buffer.from(recibido, "hex"),
            Buffer.from(req.session.csrfToken, "hex")
        );

    if (!coincide) {
        const mensaje = "Token CSRF inválido.";

        if (esApi) {
            return res.status(403).json({
                error: mensaje,
            });
        }

        return res.status(403).render("no-encontrado", {
            titulo: "Solicitud rechazada",
            mensaje,
        });
    }

    if (!esApi && req.body) {
        delete req.body._csrf;
    }

    next();
}

module.exports = { protegerFormularios };