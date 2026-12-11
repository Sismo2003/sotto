---
tema: gateway
fecha: 2026-12-11
---

# Checklist de configuración del gateway de WhatsApp

Revísalo antes de levantar un gateway nuevo o cuando algo "no conecta".

## Número y cuenta

- [ ] El número está registrado en WhatsApp en un teléfono real (o WhatsApp Business) y **recibe** el código de verificación.
  Los números VoIP pueden ser rechazados: comprobarlo **antes** de construir.
- [ ] `BOT_PHONE_NUMBER` en `.env`: solo dígitos con código de país, sin `+` ni espacios. Nunca en git.
- [ ] El teléfono principal se conecta al menos cada ~14 días o los dispositivos vinculados se caen.
- [ ] Un número **dedicado** al bot; uso con ritmo humano (riesgo de baneo, ver [[referencia-wwebjs]]).

## Contenedor

- [ ] Un contenedor por cuenta (`ACCOUNT_ID`, `CHANNEL`); sesión en un **volumen**, nunca en la imagen ni en git.
- [ ] Chromium del sistema con versión fijada y `apt-mark hold`; `PUPPETEER_EXECUTABLE_PATH` y `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true`.
- [ ] `shm_size: 512m`, `mem_limit` ≥ 1g (cada Chromium usa 300–600 MB).
- [ ] Flags: `--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage --disable-gpu --no-first-run`.
- [ ] Arranque borra `SingletonLock` y `SingletonCookie`.
- [ ] `restart: unless-stopped` y salir con error en `disconnected` (nunca re-inicializar el cliente).
- [ ] Volumen de sesión con disco de sobra (~2 GB o más).

## Salud y envíos (ADR 0013)

- [ ] Limitador de salida activo (`GATEWAY_*` en `.env`): por chat, global, tope diario, retardo con jitter, horas de silencio.
- [ ] Número nuevo: calentamiento (`GATEWAY_WARMUP_DAYS`) y nunca escribir primero.
- [ ] Un solo proceso por carpeta de sesión (candado); credenciales atómicas y con respaldo antes de re-vincular.
- [ ] Versión del cliente fijada y registrada; alerta si se repite un rechazo de protocolo.
- [ ] Estados de cuenta visibles en el admin; `LOGGED_OUT` y `RESTRICTED` avisan a una persona, nunca se re-vincula solo.
- [ ] Solo número dedicado; el admin muestra la advertencia de riesgo al emparejar.

## Seguridad

- [ ] Puerto del gateway solo en la red interna; HMAC con timestamp en ambos sentidos (`GATEWAY_HMAC_SECRET`).
- [ ] El QR/código de emparejamiento no se escribe en logs de producción.
- [ ] Nada de `.env`, sesión, números ni IDs de grupo reales en el repo (`npm run check:secrets`).

## Comportamiento

- [ ] Mensajes con id obligatorio; deduplicar por id; ignorar `fromMe` y `status@broadcast` en la entrada.
- [ ] Resolver contactos `@lid` con `getContact()`; guardar ambos valores.
- [ ] Límite de mensajes por minuto por chat y global; `sendStateTyping` antes de responder.
- [ ] Outbox con reintentos si la api no responde.
- [ ] El gateway informa sus `ChannelCapabilities` al arrancar y emite `account_status` en cada cambio.

Relacionado: [[gateway]] · [[solucion-de-errores]]
