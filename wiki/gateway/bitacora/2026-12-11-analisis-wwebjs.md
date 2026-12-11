---
tema: gateway
fecha: 2026-12-11
---

# Análisis del wwebJs de producción y primera documentación del gateway

## Qué se hizo

- Leídos `Dockerfile`, `docker-compose.yml`, `package.json`, `src/index.js` y `src/client.js` del proyecto wwebJs del dueño
  (en el servidor del dueño), sus copias `.bak` (para ver qué cambió) y las notas de incidentes del vault de Obsidian
  (logout del 2026-07-02, 17 h de silencio del 2026-07-06, watchdog, captura `fromMe`, endurecimiento de puertos).
- Creadas [[referencia-wwebjs]], [[solucion-de-errores]] y [[checklist-configuracion]].
- Se dejó la variable `BOT_PHONE_NUMBER` en `.env.example`; `ChannelEvent` pasó a aceptar cualquier `channel` y a llevar
  `capabilities` y `pairingCode`; `Account` en Prisma ganó `gatewayUrl` y `capabilities`.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| El número del bot sale de `BOT_PHONE_NUMBER` | usuario | Lo entregará después, con la cuenta de WhatsApp ya lista |
| Gateways enchufables y simultáneos (ADR 0002) | usuario | Poder añadir canales sin tocar el core |
| No reutilizar la sesión vieja del wwebJs | agente | Es de otro número y el contenedor lleva apagado desde 2026-11-27 |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| Versiones y opciones de `whatsapp-web.js` (1.34.7, `pairWithPhoneNumber`, `LocalAuth` → carpeta `session`) | Leído en `node_modules` del wwebJs |
| Proporción de `@lid` (478/489) | Contado sobre el JSON de mensajes guardado (sin copiar contenido) |
| Historia de incidentes | Notas del vault de Obsidian |

**Lo que NO está verificado:** que el wwebJs arranque hoy; que Chromium 147 siga en Debian; el código de emparejamiento
de punta a punta; la limpieza segura de la caché de sesión.

## Trampas descubiertas

- El proyecto viejo se llama `wwebJs` (con J mayúscula), no `wwebjs`.
- Su `.env`/compose tienen claves en claro: **no se copiaron** ni se mencionan aquí.
- Hay mensajes reales de clientes en su `data/`: no se llevan al repo.

## Siguiente paso

Cuando el dueño entregue el número, construir `apps/gateway` desde [[referencia-wwebjs]] y probar la vinculación
por código. Cada fallo real que aparezca va a [[solucion-de-errores]].

---
Relacionado: [[gateway]]
