---
tema: gateway
fecha: 2026-12-11
---

# Referencia: el wwebJs de producción

Fuente: lectura directa del proyecto del dueño (código, Dockerfile, compose) y de sus notas de incidentes.
**No se ejecutó nada**: el contenedor fue dado de baja a petición del dueño el 2026-11-27, así que lo de aquí es
lo que dice el código, no una prueba en vivo. Lo que no se pudo comprobar está en la sección final.

## Qué es

Un servicio Node pequeño (un solo proceso) que envuelve `whatsapp-web.js` con una API REST y un webhook.
Es el origen de lo que será `apps/gateway`. Lo consumían scripts del mismo servidor (CRM de prospección).

| Pieza | Valor real |
|---|---|
| `whatsapp-web.js` | 1.34.7 (el `package.json` pedía `^1.26.0`) |
| `puppeteer-core` | 24.38.0 (llega como dependencia) |
| Node en la imagen | 20 (`node:20-bookworm-slim`). Sotto usará Node 24: **probar compatibilidad** |
| Chromium | Del sistema (apt), **fijado a 147.0.7727.137** y marcado con `apt-mark hold` |
| Auth | `LocalAuth` con `dataPath` en un volumen → carpeta `session/` |
| API | Express 4, protegida con cabecera `x-api-key`, escucha solo en loopback del host |

## Dockerfile: por qué es como es

- **Chromium fijado.** Con la versión 150 el navegador moría con `SIGILL` (instrucción ilegal) en un CPU AMD
  Zen/Zen+ sin AVX-512; la 147 funciona. Se fija con `apt-mark hold` para que un `apt upgrade` no lo suba solo.
  Regla: si Chromium muere de golpe sin mensaje, sospecha de `SIGILL` y fija una versión anterior.
- `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` y `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true`: se usa el del sistema,
  no el que descarga puppeteer.
- El `CMD` borra `SingletonLock` y `SingletonCookie` de la carpeta de sesión **antes** de arrancar. Si el contenedor
  muere mal, Chromium deja esos archivos y el siguiente arranque cree que el perfil está en uso.

## Flags de Chromium (client.js)

```
--no-sandbox  --disable-setuid-sandbox  --disable-dev-shm-usage
--disable-accelerated-2d-canvas  --no-first-run  --disable-gpu     (headless: true)
```

- En una versión anterior también iban `--no-zygote` y `--single-process`; se quitaron en la versión que funciona.
  No los vuelvas a poner sin una razón medida.
- `--disable-dev-shm-usage` evita que `/dev/shm` pequeño tumbe Chromium. En Sotto además: `shm_size: 512m` y `mem_limit`.

## Cómo conecta y se reconecta

1. `client.initialize()` arranca Chromium y carga WhatsApp Web.
2. Sin sesión → evento `qr`: lo pinta en terminal y lo guarda como `qr.txt` y `qr.png` (se regenera ~cada 30 s).
3. Con sesión → evento `ready`; la API pasa a `ready: true`.
4. `disconnected` → **el proceso se cierra con `process.exit(1)`** (tras 2 s) y Docker lo levanta (`restart: unless-stopped`).
   **Nunca** llames `client.initialize()` otra vez sobre el mismo cliente: ver [[solucion-de-errores]].

## API REST que exponía (referencia de lo que Sotto reemplaza)

| Endpoint | Para qué |
|---|---|
| `GET /status` | `{ok, ready}`. Sin auth. Lo usaba el watchdog |
| `POST /send` | `{to, message}`; `to` puede ser número o JID. Resuelve con `getNumberId` y devuelve 404 si no existe en WhatsApp |
| `POST /send-group` | `{groupId, message}`; añade `@g.us` si falta |
| `GET /chats` | lista de chats (id, nombre, si es grupo, no leídos) |
| `GET/DELETE /messages` | cola de respaldo en archivo |

Todos devuelven 503 si `ready` es falso. En Sotto esto se sustituye por `POST /send` con `SendCommand`
firmado con HMAC e idempotente por `commandId` (ver skill `whatsapp-gateway`).

## Eventos que escuchaba y cómo salen

| Evento | Uso | Detalle a recordar |
|---|---|---|
| `message` | Mensajes entrantes. Ignora `fromMe` y `status@broadcast` | Payload: id, from, nombre, texto, `isGroup`, timestamp |
| `message_create` | Capturar lo que **sale** de la cuenta | Dispara también por los envíos del propio bot **y** por lo que se escribe desde el teléfono vinculado |

- **Idempotencia por id de mensaje.** El id (`msg.id._serialized`) es el mismo en `message_create` y en el valor que
  devuelve `sendMessage`; sirve para deduplicar. Del lote de mensajes guardados, 376 de 489 venían **sin id** (versión
  vieja): en Sotto el id es obligatorio en el contrato.
- **Entrega con respaldo.** Si el webhook no respondía, el mensaje se guardaba en un archivo JSON para no perderlo.
  Sotto debe hacer lo mismo con un *outbox* en disco/Redis cuando la api no esté disponible.
- **El webhook podía responder `{reply}`** y el gateway lo enviaba. Sotto no hace esto: responder lo decide el worker.

## Identidad de contactos: `@lid`

De 489 mensajes entrantes guardados, **478 llegaron como `...@lid`** (identificador de privacidad) y solo 11 como `...@c.us`.
El número real se obtiene con `msg.getContact()` → `contact.number` (y existe `client.getContactLidAndPhone`).
Consecuencias para Sotto:

- `Participant.ref` y `sender.ref` pueden ser un LID: **no asumas que es un teléfono**. Guarda el ref tal cual y,
  aparte, el número resuelto si está disponible.
- `mentionsBot` y `quotedFromBot` hay que calcularlos con el id del propio bot (puede ser LID **y** `@c.us`; compara con ambos).

## Vinculación del número

- Con QR: `qr` → imagen. En Sotto el QR viaja por `account_status` al admin; **no se imprime en logs de producción**.
- Con **código de emparejamiento por número** (verificado en el código de `whatsapp-web.js` 1.34.7): opción de cliente
  `pairWithPhoneNumber: { phoneNumber, showNotification, intervalMs }` y evento `code`. Es la razón de `BOT_PHONE_NUMBER`:
  el gateway pide el código con ese número y el admin lo muestra; así no hace falta una cámara.
- El `phoneNumber` va solo con dígitos y código de país, sin `+` ni espacios.

## Límites y hábitos de envío (aprendidos en el CRM que lo usaba)

- Techo diario bajo (20 WhatsApp/día en aquel uso), **5 s entre envíos** y horario de silencio (8–21 h).
- Pausa inicial aleatoria (jitter) antes de cada tanda para no parecer un reloj.
- Todo envío pasaba por una capa idempotente (tabla de envíos con id único) para no mandar dos veces.
- Sotto no escribe primero a desconocidos: solo responde. Aun así conserva el límite por chat y global (skill `whatsapp-gateway`).

## Qué se reutiliza y qué no

| Se reutiliza | No se reutiliza |
|---|---|
| Dockerfile (Chromium fijado, limpieza de `Singleton*`) | La carpeta de sesión (es de otro número; ver abajo) |
| Flags de Chromium | `API_KEY` y webhook con secreto en cabecera → HMAC con timestamp |
| Salir con error al `disconnected` | Cola de mensajes en JSON → outbox en Redis/disco |
| Resolución de contacto vía `getContact()` | Endpoints `/send` ad hoc → `SendCommand` |

## No verificado

- Que la versión 1.34.7 siga funcionando con el WhatsApp Web actual: el contenedor lleva meses apagado.
- Que Chromium 147 siga disponible en el repositorio de Debian al reconstruir la imagen (puede haberse retirado).
- Que el código de emparejamiento funcione de punta a punta con el número nuevo.
- El comportamiento exacto tras un `LOGOUT` con la carpeta de sesión vieja (si hay que borrarla para obtener QR).

Relacionado: [[gateway]] · [[solucion-de-errores]] · [[checklist-configuracion]]
