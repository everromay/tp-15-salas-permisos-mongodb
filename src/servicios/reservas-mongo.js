const mongoose = require('mongoose');
const { Reserva } = require('../modelos/reserva');

function representarReserva(reserva) {
    const formatoReserva = {
        id: reserva._id.toString(),
        estudiante: reserva.estudiante,
        email: reserva.email,
        sala: reserva.sala,
        fecha: reserva.fecha,
        turno: reserva.turno,
        personas: reserva.personas,
        estado: reserva.estado,
        propietario: reserva.propietario?.toString() ?? null,
    }
    return formatoReserva;
}

function escaparTexto(texto) {
    const especiales = "\\^$.*+?()[]{}|";
    let literal = "";

    for (const caracter of texto) {
        if (especiales.includes(caracter)) literal += "\\";
        literal += caracter;
    }

    return literal;
}

function comprobarId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
        const error = new Error("El ID de la reserva no es válido.");
        error.codigo = "ID_INVALIDO";
        throw error;
    }
}

function crearServicioReservasMongo() {

    async function comprobarPropiedad(id, usuarioId) {
        comprobarId(id);

        if (!usuarioId) {
            const error = new Error("Iniciá sesión.");
            error.estadoPermiso = 401;
            throw error;
        }

        const reserva = await Reserva.findById(id).lean();

        if (!reserva) {
            const error = new Error("La reserva no existe.");
            error.estadoPermiso = 404;
            throw error;
        }

        if (reserva.propietario?.toString() !== usuarioId) {
            const error = new Error(
                "Solo el propietario puede modificar esta reserva."
            );

            error.estadoPermiso = 403;
            throw error;
        }

        return reserva;
    }

    async function listar(sala) {
        const filtro = {};

        if (sala !== undefined) {
            if (typeof sala !== "string" || !sala.trim()) {
                const error = new Error("El filtro de sala no es válido.");
                error.codigo = "FILTRO_INVALIDO";
                throw error;
            }

            filtro.sala = sala.trim();
        }

        const documentos = await Reserva.find(filtro).lean();

        return documentos.map(representarReserva);
    }

    async function contar() {
        return await Reserva.countDocuments({});
    }

    async function obtenerPorId(id,) {
        comprobarId(id);
        const documento = await Reserva.findById(id).lean();
        return documento ? representarReserva(documento) : null;
    }

    async function crear(datos, usuarioId) {
        const documento = await Reserva.create({
            estudiante: datos.estudiante,
            email: datos.email,
            sala: datos.sala,
            fecha: datos.fecha,
            turno: datos.turno,
            personas: datos.personas,
            propietario: usuarioId,
        });
        return representarReserva(documento);
    }

    async function reemplazar(id, datos, usuarioId) {
        await comprobarPropiedad(id, usuarioId);

        const documento = await Reserva.findOneAndReplace(
            {
                _id: id,
                propietario: usuarioId
            },
            {
                estudiante: datos.estudiante,
                email: datos.email,
                sala: datos.sala,
                fecha: datos.fecha,
                turno: datos.turno,
                personas: datos.personas,
                estado: datos.estado,
                propietario: usuarioId
            },
            {
                runValidators: true,
                returnDocument: "after",
                upsert: false
            }
        );

        return documento ? representarReserva(documento) : null;
    }

    async function actualizar(id, datos, usuarioId) {
        await comprobarPropiedad(id, usuarioId);

        // Conservar acá la lista de campos
        // permitidos y las validaciones de Unidad 14.
        const cambios = {};

        for (const campo of ["personas", "estado"]) {
            if (Object.hasOwn(datos, campo)) {
                cambios[campo] = datos[campo];
            }
        }

        if (Object.keys(cambios).length === 0) {
            const error = new Error("Actualización vacía");
            error.codigo = "ENTRADA_INVALIDA";
            throw error;
        }

        const reserva = await Reserva.findOneAndUpdate(
            {
                _id: id,
                propietario: usuarioId,
            },
            {
                $set: cambios,
            },
            {
                runValidators: true,
                returnDocument: "after",
                upsert: false,
            }
        );

        return reserva ? representarReserva(reserva) : null;
    }

    async function eliminar(id, usuarioId) {
        await comprobarPropiedad(id, usuarioId);

        const resultado = await Reserva.deleteOne({
            _id: id,
            propietario: usuarioId,
        });

        return resultado.deletedCount === 1;
    }

    async function buscar(criterios) {
        const filtro = {};

        if (criterios.q !== "") {
            filtro.estudiante = {
                $regex: escaparTexto(criterios.q),
                $options: "i",
            };
        }

        if (criterios.sala !== "") {
            filtro.sala = criterios.sala;
        }

        let ordenMongo = { estudiante: 1, _id: 1 };

        if (criterios.orden === "personas-asc") {
            ordenMongo = { personas: 1, _id: 1 };
        }

        if (criterios.orden === "personas-desc") {
            ordenMongo = { personas: -1, _id: 1 };
        }

        const { pagina, limite } = criterios;
        const salto = (pagina - 1) * limite;

        const total = await Reserva.countDocuments(filtro);

        const documentos = await Reserva.find(filtro)
            .sort(ordenMongo)
            .skip(salto)
            .limit(limite)
            .lean();

        return {
            datos: documentos.map(representarReserva),
            pagina,
            limite,
            total,
            paginas: Math.ceil(total / limite),
        };
    }

    async function consultar(sala, orden = "estudiante", pagina = 1, limite = 2) {
        const filtro = {};
        if (sala !== undefined) {
            filtro.sala = sala.trim();
        }
        let ordenamiento = { estudiante: 1, _id: 1 };
        if (orden === "personas-asc") {
            ordenamiento = { personas: 1, _id: 1 };
        }
        if (orden === "personas-desc") {
            ordenamiento = { personas: -1, _id: 1 };
        }
        const salto = (pagina - 1) * limite;
        const total = await Reserva.countDocuments(filtro);
        const documentos = await Reserva.find(filtro)
            .sort(ordenamiento)
            .skip(salto)
            .limit(limite)
            .lean();

        return {
            datos: documentos.map(representarReserva),
            pagina,
            limite,
            total,
            paginas: Math.ceil(total / limite),
        };
    }

    async function consultarPropietario(id, usuarioId) {
        await comprobarPropiedad(id, usuarioId);

        const documento = await Reserva.findOne({
            _id: id,
            propietario: usuarioId,
        })
            .select("propietario")
            .populate("propietario", "email")
            .lean();

        if (!documento) {
            const error = new Error("La reserva no existe.");
            error.estadoPermiso = 404;
            throw error;
        }

        return {
            id: documento._id.toString(),
            propietario: documento.propietario
                ? {
                    id: documento.propietario._id.toString(),
                    email: documento.propietario.email,
                }
                : null,
        };
    }

    return {
        listar,
        contar,
        obtenerPorId,
        crear,
        reemplazar,
        actualizar,
        eliminar,
        consultar,
        buscar,
        comprobarPropiedad,
        consultarPropietario
    };
}

module.exports = { crearServicioReservasMongo }