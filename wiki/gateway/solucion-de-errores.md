---
tema: gateway
fecha: 2026-12-11
---

# Solución de errores del gateway

Documento vivo. Formato: **síntoma → causa → arreglo → cómo evitarlo**. Cada fallo nuevo se añade aquí con la
fecha. Los de abajo ocurrieron de verdad en el wwebJs de producción salvo que diga lo contrario.

## 1. Quedó "zombi" mostrando QR que nadie ve (2026-07-02)

- **Síntoma:** todos los envíos fallaban con "cliente no listo" (55 en 7 días); los logs mostraban
  `Failed to add page binding with name onQRChangedEvent: window['onQRChangedEvent'] already exists!`.
- **Causa:** tras un `disconnected`, el código llamaba otra vez `client.initialize()` sobre el **mismo** cliente.
  Puppeteer conserva los page bindings y revienta.
- **Arreglo:** en `disconnected`, terminar el proceso (`process.exit(1)` con ~2 s de gracia). Docker (`restart: unless-stopped`)
  levanta un proceso limpio que vuelve a mostrar QR.
- **Evitarlo:** nunca re-inicializar un `Client`. Además el gateway debe emitir `account_status: disconnected`
  antes de salir para que el admin avise.

## 2. `LOGOUT`: el teléfono desvinculó la sesión

- **Síntoma:** log `Desconectado: LOGOUT`; `ready:false` y no vuelve solo.
- **Causa:** desvinculación manual desde el teléfono, límite de dispositivos, o decisión de WhatsApp.
- **Arreglo:** hace falta una persona: Ajustes → Dispositivos vinculados → Vincular → escanear (o código por número).
- **Evitarlo:** reiniciar el contenedor **no** arregla un LOGOUT. Un auto-reinicio sirve para caídas, no para esto;
  el watchdog debe distinguir "contenedor caído" (reiniciar) de "sesión cerrada" (avisar a una persona).
  Pendiente de diseño: aviso al admin/Telegram si `ready:false` dura más de 30 min.

## 3. Chromium muere de golpe sin error claro (`SIGILL`)

- **Síntoma:** el navegador se cae al arrancar o al primer uso; en logs aparece `SIGILL` / instrucción ilegal.
- **Causa:** una versión nueva de Chromium compilada con instrucciones que el CPU no tiene (AVX-512 en un AMD Zen/Zen+).
- **Arreglo:** instalar una versión anterior fija (147.0.7727.137 funcionó) y `apt-mark hold`.
- **Evitarlo:** fijar la versión en el Dockerfile; no hacer `apt upgrade` a ciegas al reconstruir.
- **Ojo:** si la 147 ya no está en el repo de Debian, habrá que buscar otra que funcione y anotarla aquí.

## 4. El contenedor no arranca tras un cierre brusco ("perfil en uso")

- **Síntoma:** Chromium se queja de que el perfil ya está abierto.
- **Causa:** archivos `SingletonLock` / `SingletonCookie` que quedaron en la carpeta de sesión.
- **Arreglo:** borrarlos antes de iniciar (el `CMD` del wwebJs lo hace con `find ... -delete`).

## 5. Los mensajes llegan como `@lid` y no sé de quién son

- **Síntoma:** el `from` no parece un teléfono; no coincide con ningún contacto.
- **Causa:** WhatsApp usa identificadores de privacidad (LID). En el lote real, 478 de 489 mensajes eran LID.
- **Arreglo:** resolver con `msg.getContact()` → `.number`. Guardar ambos valores.
- **Evitarlo:** no usar el `from` como si fuera un teléfono, ni como única clave de persona sin pensarlo.

## 6. El bot "se responde a sí mismo" o procesa dos veces un mensaje

- **Causa:** `message_create` dispara también para lo que envía el propio bot y para lo que se escribe desde el teléfono
  vinculado. Un mismo mensaje puede verse por dos eventos.
- **Arreglo:** deduplicar por id de mensaje (`id._serialized`) y descartar `fromMe` en el camino de entrada.

## 7. Se perdieron mensajes mientras la api estaba caída

- **Causa:** el webhook falló y no había respaldo (en el wwebJs se guardaba en un JSON; es frágil).
- **Arreglo en Sotto:** outbox en disco/Redis con reintentos y backoff; la api ingiere de forma idempotente por `messageRef`.

## 8. "Silencio" que parece un fallo del bot pero no lo es

- **Caso real (2026-07-06):** 17 h sin envíos con todo "OK": el bot y los crons estaban sanos; no quedaban leads aprobados.
- **Lección:** un healthcheck que solo detecta errores no detecta "no hay trabajo". En Sotto, además de `ready`,
  vigilar actividad esperada (mensajes recibidos, turnos procesados) y reportar la diferencia entre "roto" y "callado".

## 9. La carpeta de sesión crece mucho

- **Dato:** la sesión del wwebJs pesaba ~1,7 GB (caché de Chromium).
- **Qué hacer:** reservar disco para el volumen de sesión, no incluirla en backups de código ni en imágenes, y vigilar su tamaño.
  Limpieza segura de la caché: **sin verificar**; no borres la sesión sin saber que puedes volver a vincular.

## 10. Puerto del gateway accesible desde fuera

- **Caso real:** la API del wwebJs estuvo publicada en todas las interfaces y alcanzable desde internet vía el router; se cerró.
- **Regla:** el puerto del gateway nunca se publica; solo la red interna de Docker, con HMAC.

## 11. WhatsApp rechaza el cliente (405) o el QR nunca aparece

- **Síntoma:** el cliente se cierra antes de mostrar QR/código; en Baileys el código es 405.
- **Causa:** la versión de WhatsApp Web que lleva el cliente caducó (pasa en semanas). Fuente: NanoClaw. Con whatsapp-web.js
  hay un riesgo análogo cuando WhatsApp cambia su web.
- **Arreglo:** subir/fijar una versión vigente del cliente; en Baileys, obtener la versión actual (tracker de wppconnect,
  luego `sw.js`, que a veces responde 429) y **no** caer a la incluida.
- **Evitarlo:** registrar la versión del cliente al arrancar y reportar "cliente desactualizado" en vez de reintentar en bucle (ADR 0013).

## 12. Credenciales corruptas tras un cierre (archivo de 0 bytes)

- **Causa:** iniciar una segunda conexión mientras la anterior cierra puede truncar el archivo de credenciales (NanoClaw).
- **Arreglo:** restaurar el respaldo; si no hay, hay que vincular de nuevo.
- **Evitarlo:** escritura atómica de credenciales, respaldo antes de re-vincular y nunca dos conexiones a la vez.

## 13. "Dueño ocupado" por un candado huérfano

- **Síntoma:** el gateway se niega a arrancar diciendo que otro proceso usa la sesión (OpenClaw: `owner_busy`).
- **Arreglo:** parar **todos** los procesos que usen esa carpeta, mover solo el archivo `.lock` a un respaldo y arrancar uno. No reclamar candados por antigüedad.

## 14. Muchos intentos de vincular y WhatsApp bloquea ("no se pueden vincular dispositivos ahora")

- **Causa:** reintentar la vinculación (con credenciales viejas o nuevas) repetidamente.
- **Arreglo:** esperar; no seguir intentando.
- **Evitarlo:** tope de 2 reintentos de vinculación en 24 h y paso a `RESTRICTED` (ADR 0013).

## Plantilla para un fallo nuevo

```
## N. Título del fallo (fecha)
- **Síntoma:** …
- **Causa:**
- **Arreglo:**
- **Evitarlo:**
```

Relacionado: [[gateway]] · [[referencia-wwebjs]] · [[checklist-configuracion]]
