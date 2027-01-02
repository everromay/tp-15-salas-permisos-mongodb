# TP-15 — Sistema de Reservas de Salas con Permisos y Seguridad en MongoDB

## Descripción

Aplicación web desarrollada con Node.js, Express, EJS, MongoDB Atlas y Mongoose para gestionar reservas de salas.

Este trabajo práctico continúa el TP14 e incorpora:

- Asociación de reservas con usuarios propietarios.
- Autorización de operaciones según la propiedad de cada reserva.
- Consulta privada del propietario mediante populate de Mongoose.
- Protección CSRF.
- Limitación de intentos fallidos de autenticación.
- Cabeceras HTTP de seguridad mediante Helmet.
- Actualización y auditoría de dependencias.

Se mantienen las funcionalidades CRUD, autenticación, sesiones persistentes, búsqueda literal, filtros, ordenamiento y paginación.

## Tecnologías utilizadas

- Node.js 24.
- JavaScript.
- Express.js.
- MongoDB Atlas.
- MongoDB Driver 7.9.1.
- Mongoose 9.13.1.
- EJS.
- express-ejs-layouts.
- Morgan.
- bcryptjs.
- express-session.
- connect-mongo 6.0.0.
- Helmet 9.0.0.
- Node.js Crypto.
- Postman.
- ESLint.
- Prettier.

## Estructura del proyecto

- `src/config/`: configuración del entorno, conexión a MongoDB y sesiones.
- `src/controladores/`: controladores de reservas y autenticación.
- `src/middleware/`: autenticación, CSRF, limitación de intentos, validaciones y manejo de errores.
- `src/modelos/`: modelos de reservas y usuarios.
- `src/rutas/`: rutas web y API REST.
- `src/servicios/`: operaciones sobre reservas y usuarios.
- `views/auth/`: vistas de autenticación.
- `views/reservas/`: vistas de gestión de reservas.
- `views/layouts/`: estructura general de las páginas.
- `public/`: archivos estáticos.
- `scripts/`: scripts auxiliares.

## Instalación y configuración

1. Clonar o descargar el repositorio.
2. Abrir una terminal en la carpeta del proyecto.
3. Instalar las dependencias:

```bash
npm ci
```

4. Crear el archivo `.env` tomando como referencia `.env.example`.
5. Configurar las variables de entorno:

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CONTRASENA@CLUSTER/reservas_salas_u15
SESSION_SECRET=REEMPLAZAR_POR_UN_SECRETO_ALEATORIO
```

El secreto de sesión debe contener al menos 32 caracteres y puede generarse mediante:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

El archivo `.env` contiene información privada y no debe incluirse en el repositorio.

## Base de datos

La base de datos utilizada es `reservas_salas_u15`.

| Colección | Descripción |
|---|---|
| reservas | Reservas de salas y referencias a sus propietarios |
| usuarios | Cuentas de usuarios registrados |
| sesiones | Sesiones persistentes administradas mediante connect-mongo |

Se utiliza una base de datos independiente, conservando las bases correspondientes a los trabajos prácticos anteriores.

## Ejecución

Iniciar el servidor mediante:

```bash
npm start
```

También puede ejecutarse directamente mediante:

```bash
node --env-file=.env src/index.js
```

La aplicación estará disponible en:

http://localhost:3000

## Registro y autenticación

Los usuarios pueden registrarse mediante email y contraseña.

Las contraseñas se almacenan mediante hashes generados con bcryptjs y nunca en texto plano.

El email identifica de manera única a cada usuario.

Cuando las credenciales son correctas, se regenera la sesión para prevenir ataques de fijación de sesión y se almacenan los datos públicos del usuario en `req.session.usuario`.

El registro no inicia sesión automáticamente.

## Sesiones persistentes

Las sesiones se administran mediante express-session y connect-mongo, reutilizando la conexión existente de Mongoose.

La configuración se encuentra en `src/config/sesion.js`.

| Propiedad | Valor |
|---|---|
| Nombre de cookie | reservas.sid |
| httpOnly | true |
| sameSite | lax |
| secure | true en producción |
| path | / |
| maxAge | 1 hora |
| resave | false |
| saveUninitialized | false |

La cookie contiene el identificador firmado de la sesión. Los datos del usuario y el token CSRF se almacenan del lado del servidor.

El cierre de sesión destruye la sesión en MongoDB y elimina la cookie del cliente.

## Propiedad de las reservas

El modelo Reserva incorpora el campo propietario:

```javascript
propietario: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Usuario",
  required: true,
  immutable: true,
}
```

Este campo establece una referencia al usuario que creó la reserva.

El propietario se obtiene exclusivamente del identificador del usuario autenticado:

```javascript
req.session.usuario.id
```

No se permite establecer ni modificar el propietario mediante los datos enviados por el cliente.

Las reservas históricas que no poseen propietario pueden consultarse públicamente, pero no pueden editarse ni eliminarse. No se les asigna automáticamente un propietario.

## Autorización por propietario

La autenticación permite identificar al usuario, mientras que la autorización determina qué operaciones puede realizar.

Las consultas generales y los detalles de las reservas son públicos.

Las operaciones de edición, actualización parcial y eliminación requieren que el usuario autenticado sea propietario de la reserva.

El servicio de reservas incorpora la función `comprobarPropiedad` para verificar esta condición.

Las operaciones de escritura utilizan filtros que incluyen tanto el identificador de la reserva como el identificador del propietario:

```javascript
{
  _id: id,
  propietario: usuarioId,
}
```

El reemplazo completo conserva el propietario original y las actualizaciones parciales no permiten modificarlo.

Los controles de autorización se ejecutan en el servidor, independientemente de los botones visibles en la interfaz.

## Consulta privada del propietario

Se utiliza populate de Mongoose para recuperar información del usuario asociado a una reserva.

La consulta selecciona el email del propietario sin recuperar contraseñas ni hashes.

Esta información solamente puede ser consultada por el propietario autenticado.

Rutas disponibles:

- `GET /reservas/:id/propietario`
- `GET /api/reservas/:id/propietario`

Si la cuenta relacionada no existe, la aplicación contempla la ausencia de información del propietario.

El email de la cuenta propietaria no se expone en los listados públicos. El email registrado como dato de la reserva es un campo independiente.

## Protección CSRF

Se implementó un middleware de protección contra solicitudes falsificadas entre sitios.

Archivo:

`src/middleware/csrf.js`

El token se genera mediante el módulo nativo Crypto:

```javascript
crypto.randomBytes(32).toString("hex")
```

El token queda asociado a la sesión del usuario.

Se protegen las solicitudes:

- POST.
- PUT.
- PATCH.
- DELETE.

### Protección de formularios web

Los formularios EJS incorporan un campo oculto:

```html
<input type="hidden" name="_csrf" value="<%= csrfToken %>">
```

Se aplica a los formularios de registro, inicio de sesión, cierre de sesión, creación, edición, cambio de estado y eliminación de reservas.

El middleware elimina el campo `_csrf` después de validarlo, antes de ejecutar las validaciones de los datos.

### Protección de la API REST

El token puede obtenerse mediante:

```http
GET /api/auth/csrf
```

Ejemplo de respuesta:

```json
{
  "csrfToken": "TOKEN_GENERADO_POR_EL_SERVIDOR"
}
```

Las solicitudes de escritura deben incluir la cabecera:

```http
X-CSRF-Token: TOKEN_GENERADO_POR_EL_SERVIDOR
```

También deben conservar la cookie correspondiente a la sesión.

La comparación de tokens utiliza `crypto.timingSafeEqual()`.

Los tokens ausentes o inválidos generan una respuesta HTTP 403.

El token se renueva al iniciar sesión y se invalida al cerrar sesión.

## Limitación de intentos de autenticación

Se implementó un mecanismo de rate limiting mediante:

`src/middleware/limite-login.js`

Características:

- Cinco intentos fallidos permitidos por dirección IP.
- Ventana temporal de 15 minutos.
- Bloqueo del sexto intento.
- Respuesta HTTP 429 Too Many Requests.
- Cabecera Retry-After.
- Reinicio del contador después de una autenticación correcta.
- Contador compartido entre las rutas web y API.

El contador se almacena en memoria mediante Map.

Los usuarios que comparten una dirección IP también comparten el límite de intentos.

El contador se reinicia al reiniciar el servidor. No constituye un sistema distribuido de limitación de solicitudes.

## Cabeceras de seguridad

Se incorporó Helmet como middleware global en `src/app.js`.

Entre las cabeceras configuradas se encuentran:

- Content-Security-Policy.
- X-Content-Type-Options.
- X-Frame-Options.
- Referrer-Policy.
- Cross-Origin-Opener-Policy.
- Cross-Origin-Resource-Policy.

La configuración permite utilizar HTTP durante el desarrollo local.

Las políticas relacionadas con HTTPS se habilitan en producción. La configuración definitiva del despliegue y del proxy inverso queda fuera del alcance de este trabajo práctico.

## Funcionalidades de reservas

Cada reserva contiene:

- Estudiante.
- Email.
- Sala.
- Fecha.
- Turno.
- Cantidad de personas.
- Estado.
- Propietario.

La aplicación permite crear, listar, consultar, editar, actualizar parcialmente y eliminar reservas.

Se mantienen la búsqueda literal por estudiante, el filtro exacto por sala, el ordenamiento y la paginación.

## Rutas web de autenticación

| Método | Ruta | Descripción |
|---|---|---|
| GET | /auth/registro | Mostrar formulario de registro |
| POST | /auth/registro | Registrar usuario |
| GET | /auth/login | Mostrar formulario de autenticación |
| POST | /auth/login | Iniciar sesión |
| POST | /auth/salir | Cerrar sesión |

Todas las solicitudes POST requieren un token CSRF válido.

## Rutas web de reservas

| Método | Ruta | Acceso |
|---|---|---|
| GET | /reservas | Público |
| GET | /reservas/:id | Público |
| GET | /reservas/nueva | Usuario autenticado |
| POST | /reservas | Usuario autenticado |
| GET | /reservas/:id/editar | Propietario |
| POST | /reservas/:id/editar | Propietario |
| GET | /reservas/:id/estado | Propietario |
| POST | /reservas/:id/estado | Propietario |
| GET | /reservas/:id/eliminar | Propietario |
| POST | /reservas/:id/eliminar | Propietario |
| GET | /reservas/:id/propietario | Propietario |

Los usuarios no autenticados son redirigidos al inicio de sesión cuando intentan acceder a una ruta web protegida.

## API REST

### Endpoints de autenticación

| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/auth/csrf | Obtener token CSRF |
| POST | /api/auth/registro | Registrar usuario |
| POST | /api/auth/login | Iniciar sesión |
| GET | /api/auth/sesion | Consultar sesión activa |
| POST | /api/auth/salir | Cerrar sesión |

### Endpoints de reservas

| Método | Ruta | Acceso |
|---|---|---|
| GET | /api/reservas | Público |
| GET | /api/reservas/consulta | Público |
| GET | /api/reservas/:id | Público |
| POST | /api/reservas | Usuario autenticado |
| PUT | /api/reservas/:id | Propietario |
| PATCH | /api/reservas/:id | Propietario |
| DELETE | /api/reservas/:id | Propietario |
| GET | /api/reservas/:id/propietario | Propietario |

Las operaciones de escritura requieren una sesión activa cuando corresponda y un token CSRF válido.

## Códigos de respuesta HTTP

| Código | Descripción |
|---|---|
| 200 | Operación correcta |
| 201 | Recurso creado |
| 204 | Operación correcta sin contenido |
| 303 | Redirección web |
| 400 | Datos o parámetros inválidos |
| 401 | Usuario no autenticado o credenciales incorrectas |
| 403 | Permisos insuficientes o token CSRF inválido |
| 404 | Recurso inexistente |
| 409 | Email registrado anteriormente |
| 429 | Demasiados intentos de autenticación |
| 500 | Error interno del servidor |

## Validaciones

Se mantienen las validaciones desarrolladas en los trabajos prácticos anteriores:

- Estudiante obligatorio.
- Email válido.
- Sala Norte, Sala Sur o Sala Multimedia.
- Fecha obligatoria.
- Turno Mañana, Tarde o Noche.
- Cantidad de personas entera entre 1 y 6.
- Estado pendiente o confirmada.
- Identificadores válidos.
- Rechazo de campos adicionales no permitidos.
- Protección del campo propietario.

Las actualizaciones parciales permiten modificar únicamente los campos autorizados.

## Criterios de consulta

| Parámetro | Regla | Predeterminado |
|---|---|---|
| q | Búsqueda literal, máximo 60 caracteres | Vacío |
| sala | Coincidencia exacta, máximo 80 caracteres | Vacío |
| orden | estudiante, personas-asc, personas-desc | estudiante |
| pagina | Entero entre 1 y 1000 | 1 |
| limite | Entero entre 1 y 20 | 2 |

La búsqueda no distingue mayúsculas de minúsculas, pero distingue tildes.

Se rechazan parámetros repetidos, desconocidos y valores inválidos.

Las consultas utilizan countDocuments(), sort(), skip() y limit().

La API devuelve datos, pagina, limite, total y paginas.

Ejemplo:

```http
GET /api/reservas/consulta?q=ana&sala=Sala%20Norte&orden=personas-desc&pagina=1&limite=2
```

## Configuración de Postman

Se pueden utilizar las siguientes variables de entorno:

- `baseUrl`: http://localhost:3000
- `csrfToken`: token obtenido desde la API.
- `idReserva`: identificador de la reserva seleccionada.

Secuencia de solicitudes:

1. Obtener el token mediante GET /api/auth/csrf.
2. Conservar la cookie de sesión.
3. Registrar un usuario o iniciar sesión enviando el token.
4. Obtener un nuevo token después de iniciar sesión.
5. Realizar las operaciones autorizadas sobre reservas.
6. Cerrar sesión utilizando el token vigente.
7. Obtener un nuevo token antes de iniciar otra sesión.

### Ejemplo de creación de reserva

```http
POST /api/reservas
Content-Type: application/json
X-CSRF-Token: {{csrfToken}}
```

```json
{
  "estudiante": "Estudiante de prueba TP15",
  "email": "prueba15@example.com",
  "sala": "Sala Norte",
  "fecha": "2026-12-22",
  "turno": "Mañana",
  "personas": 3
}
```

El propietario se asigna automáticamente desde la sesión.

## Pruebas funcionales

Se utilizaron dos cuentas ficticias para comprobar la separación de permisos entre propietarios.

### Pruebas comprobadas

| Prueba | Resultado |
|---|---|
| Registro de dos usuarios | Correcto |
| Inicio y cierre de sesión web | Correcto |
| Creación de reservas por distintos usuarios | Correcto |
| Consulta pública de reservas | Correcto |
| Búsqueda, filtros y paginación | Correcto |
| Edición de reserva propia | Correcto |
| Cambio de estado de reserva propia | Correcto |
| Conservación del propietario | Correcto |
| Consulta privada del propietario | Correcto |
| Acceso directo a edición de reserva ajena | HTTP 403 |
| Acceso a cambio de estado de reserva ajena | HTTP 403 |
| Acceso a eliminación de reserva ajena | HTTP 403 |
| Consulta del propietario de reserva ajena | HTTP 403 |
| Acceso web protegido sin sesión | Redirección al login |
| Consulta pública de API sin sesión, antes de CSRF | HTTP 200 |
| Creación mediante API sin sesión, antes de CSRF | HTTP 401 |
| Inicio de sesión con CSRF | Correcto |
| Creación web con CSRF | Correcto |
| Cierre de sesión con CSRF | Correcto |
| Bloqueo del sexto intento fallido de login web | HTTP 429 |
| Compatibilidad con connect-mongo 6.0.0 | Correcto |
| Cabeceras HTTP de Helmet | Correcto |

### Matriz de resultados esperados de la API

| Operación | Resultado esperado |
|---|---|
| Consulta pública | HTTP 200 |
| Creación autenticada con CSRF válido | HTTP 201 |
| Reemplazo de reserva propia | HTTP 200 |
| Actualización parcial de reserva propia | HTTP 200 |
| Eliminación de reserva propia | HTTP 204 |
| Modificación de reserva ajena | HTTP 403 |
| Eliminación de reserva ajena | HTTP 403 |
| Consulta privada de propietario ajeno | HTTP 403 |
| Solicitud protegida sin sesión y con CSRF válido | HTTP 401 |
| Solicitud sin token CSRF | HTTP 403 |
| Solicitud con token CSRF inválido o anterior | HTTP 403 |
| Consulta de reserva inexistente | HTTP 404 |
| Sexto intento fallido de autenticación | HTTP 429 |

Las pruebas adicionales de Postman correspondientes a esta matriz no se ejecutaron de forma individual durante la revisión final.

## Verificación del código

Para aplicar el formato establecido por Prettier:

```bash
npm run format
```

Para comprobar el formato y las reglas de calidad:

```bash
npm run check
```

Resultado obtenido de Prettier:

```text
All matched files use Prettier code style!
```

## Auditoría de dependencias

Durante la instalación de Helmet se detectaron dos vulnerabilidades críticas relacionadas con el driver MongoDB utilizado por connect-mongo 5.1.0.

Se realizó una actualización controlada de las dependencias:

```bash
npm install connect-mongo@6.0.0 mongodb@7.9.1
```

Se adaptó la importación de MongoStore:

```javascript
const { MongoStore } = require("connect-mongo");
```

Se verificó el funcionamiento de la conexión, el inicio de sesión y el cierre de sesión después de la actualización.

Comando de auditoría:

```bash
npm audit
```

Resultado obtenido después de actualizar las dependencias:

```text
found 0 vulnerabilities
```

No se utilizó npm audit fix --force.

## Consideraciones de seguridad

- Las contraseñas se almacenan mediante hashes.
- Las credenciales y secretos permanecen fuera del repositorio.
- Las sesiones se almacenan en MongoDB.
- La sesión se regenera al iniciar sesión.
- Las cookies utilizan HttpOnly y SameSite.
- Las operaciones de escritura se protegen mediante CSRF.
- El propietario se determina exclusivamente desde la sesión.
- Los permisos se comprueban en el servidor.
- Las consultas privadas no exponen contraseñas ni hashes.
- Los intentos fallidos de autenticación están limitados.
- Helmet incorpora cabeceras HTTP de seguridad.
- No se incorporan JWT ni roles de usuario.

## Conclusión

El TP15 amplía el sistema de reservas desarrollado en las unidades anteriores mediante la incorporación de autorización por propietario y mecanismos adicionales de seguridad.

Se mantienen las funcionalidades CRUD, las consultas públicas, la autenticación y las sesiones persistentes en MongoDB Atlas.

La implementación incorpora protección CSRF, limitación de intentos fallidos, consultas privadas mediante populate y cabeceras de seguridad con Helmet.

También se actualizaron las dependencias vulnerables, obteniendo una auditoría sin vulnerabilidades detectadas.