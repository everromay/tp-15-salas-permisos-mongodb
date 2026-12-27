# Trabajo Práctico 15 - Reservas de Salas

## Descripción

Aplicación web para gestionar reservas de salas de estudio, desarrollada con Node.js, Express, EJS y MongoDB Atlas.

Este proyecto continúa el Trabajo Práctico 14 e incorpora nuevas funcionalidades de seguridad.

La aplicación permite:

- Registrar usuarios e iniciar sesión.
- Crear reservas de salas.
- Consultar y buscar reservas.
- Editar reservas propias.
- Modificar parcialmente una reserva.
- Eliminar reservas propias.
- Consultar la cuenta creadora de una reserva.
- Proteger formularios mediante tokens CSRF.
- Limitar los intentos fallidos de inicio de sesión.

## Tecnologías utilizadas

- Node.js
- Express
- EJS
- MongoDB Atlas
- Mongoose
- express-session
- connect-mongo
- bcryptjs
- Helmet
- express-rate-limit

## Instalación

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Crear un archivo `.env` en la raíz del proyecto.

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@CLUSTER/reservas_salas_u15
SESSION_SECRET=reemplazar_por_un_secreto_largo_y_aleatorio
```

Reemplazar los valores de ejemplo por los correspondientes a la configuración local.

El archivo `.env` no debe subirse al repositorio.

### 3. Ejecutar el proyecto

```bash
npm start
```

Abrir en el navegador:

http://localhost:3000

## Modelo de reservas

Cada reserva contiene los siguientes campos:

| Campo | Descripción |
|---|---|
| estudiante | Nombre del estudiante |
| email | Correo electrónico |
| sala | Sala seleccionada |
| fecha | Fecha de la reserva |
| turno | Mañana, tarde o noche |
| personas | Cantidad de personas |
| estado | Pendiente o confirmada |
| propietario | ID del usuario que creó la reserva |

En el TP15 se agregó el campo `propietario`:

```javascript
propietario: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Usuario",
    required: true,
    immutable: true
}
```

Este campo relaciona cada reserva con el usuario que la creó.

## Propiedad y permisos

Cada reserva nueva queda asociada automáticamente al usuario autenticado.

El identificador del propietario se obtiene desde:

```javascript
req.session.usuario.id
```

El cliente no puede elegir ni modificar el propietario.

Antes de editar, actualizar o eliminar una reserva, se ejecuta:

```javascript
comprobarPropiedad(id, usuarioId)
```

Esta función verifica:

1. Que el identificador sea válido.
2. Que la reserva exista.
3. Que el usuario autenticado sea su propietario.

Si un usuario intenta modificar una reserva ajena, el servidor responde con un error HTTP 403.

Las reservas anteriores que no tienen propietario pueden consultarse, pero no modificarse.

## Operaciones disponibles

### GET

Permite consultar las reservas y sus detalles.

Las consultas públicas no requieren iniciar sesión.

### POST

Permite crear una reserva.

Requiere una sesión autenticada y un token CSRF válido.

### PUT

Permite reemplazar los datos editables de una reserva.

Solo puede realizarlo su propietario.

### PATCH

Permite modificar parcialmente una reserva.

Los campos permitidos son:

- `personas`
- `estado`

Solo puede realizarlo su propietario.

### DELETE

Permite eliminar una reserva.

Solo puede realizarlo su propietario.

## Consulta de la cuenta creadora

Se incorporó una consulta privada utilizando `populate()` de Mongoose.

```javascript
.populate("propietario", "email")
```

Esta operación permite recuperar el correo electrónico del usuario relacionado con una reserva.

La consulta está disponible únicamente para el propietario.

No se devuelve la contraseña ni su hash.

## Protección CSRF

Se implementó un middleware para proteger las solicitudes que modifican información.

El servidor genera un token aleatorio mediante:

```javascript
randomBytes(32).toString("hex")
```

El token se almacena en la sesión del usuario.

En los formularios EJS se envía mediante un campo oculto:

```html
<input
    type="hidden"
    name="_csrf"
    value="<%= csrfToken %>"
>
```

En las solicitudes API se envía mediante la cabecera:

```http
X-CSRF-Token: TOKEN
```

El servidor comprueba el token utilizando `timingSafeEqual()`.

Si el token falta o es incorrecto, la solicitud se rechaza con un error HTTP 403.

Después de iniciar sesión se genera un nuevo token CSRF.

### Obtener el token desde la API

```http
GET /api/auth/csrf
```

Ejemplo de respuesta:

```json
{
    "csrfToken": "TOKEN_GENERADO_POR_EL_SERVIDOR"
}
```

## Límite de intentos de login

Se incorporó `express-rate-limit` para limitar los intentos fallidos de inicio de sesión.

La configuración establece:

- Máximo de 5 intentos fallidos.
- Ventana de 15 minutos.
- Respuesta HTTP 429 cuando se supera el límite.

El límite se aplica tanto al login web como al login API.

Los inicios de sesión correctos no consumen el límite.

## Seguridad con Helmet

Se incorporó Helmet para configurar cabeceras HTTP de seguridad.

Estas cabeceras ayudan a proteger la aplicación frente a determinados ataques y comportamientos inseguros del navegador.

La configuración se aplica desde:

```text
src/app.js
```

## Pruebas de funcionamiento

Las pruebas deben realizarse desde el navegador y Postman.

| Prueba | Resultado esperado |
|---|---|
| Consultar reservas sin sesión | 200 |
| Crear reserva con sesión y CSRF válido | 201 |
| Modificar una reserva propia | 200 |
| Modificar una reserva ajena | 403 |
| Eliminar una reserva ajena | 403 |
| Enviar una solicitud sin CSRF | 403 |
| Consultar una reserva inexistente | 404 |
| Acceder a una operación privada sin sesión | 401 en API |
| Superar el límite de intentos fallidos | 429 |

### Pruebas con dos usuarios

Para comprobar los permisos se utilizan dos cuentas de prueba.

**Usuario A:**

1. Inicia sesión.
2. Crea una reserva.
3. Modifica su reserva.
4. Consulta la cuenta creadora.

**Usuario B:**

1. Inicia sesión.
2. Consulta la reserva del usuario A.
3. Intenta modificarla.
4. Intenta eliminarla.

**Resultado esperado:**

El usuario B puede consultar la reserva, pero recibe un error HTTP 403 al intentar modificarla o eliminarla.

## Códigos de respuesta HTTP

| Código | Significado |
|---|---|
| 200 | Operación correcta |
| 201 | Reserva creada |
| 204 | Reserva eliminada |
| 400 | Datos inválidos |
| 401 | Usuario no autenticado |
| 403 | Operación no permitida o token CSRF inválido |
| 404 | Recurso inexistente |
| 429 | Demasiados intentos de login |
| 500 | Error interno del servidor |

## Comprobaciones del proyecto

Para verificar el formato y la calidad del código:

```bash
npm run format
npm run check
```

Para revisar posibles vulnerabilidades en las dependencias:

```bash
npm audit
```

Los resultados deben registrarse después de ejecutar las comprobaciones.

## Conclusión

En este trabajo práctico se ampliaron las funcionalidades del sistema de reservas desarrollado en la Unidad 14.

El principal cambio fue incorporar la propiedad de las reservas, permitiendo que cada usuario pueda modificar o eliminar únicamente las que le pertenecen.

También se agregaron medidas de seguridad como la protección CSRF, el límite de intentos de inicio de sesión y las cabeceras HTTP proporcionadas por Helmet.

Estas mejoras permiten reforzar la seguridad de la aplicación sin perder las funcionalidades desarrolladas anteriormente.