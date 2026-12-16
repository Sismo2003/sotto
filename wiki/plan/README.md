---
tipo: tema
estado: en-curso
---

# plan

Plan de construcción por fases, del diseño a la versión 0.1. Creado el 2026-12-16. El diseño está en
`docs/architecture.md`; aquí va solo el **orden**, qué cuenta como terminado y qué decisión hace falta en cada paso.

## Idea central: empezar sin WhatsApp

El core solo conoce el contrato (`ChannelEvent` / `SendCommand`, ADR 0002). Por eso lo primero que se conecta es un
**gateway simulado**: un programa de terminal que finge ser un grupo. Ventajas: no espera al número ni a elegir
librería, no arriesga ningún baneo y después sirve para las pruebas automáticas. WhatsApp entra en la fase 2.

## Estado

Fases 0 y 1 **terminadas** el 2026-12-16 ([[2026-12-16-fases-0-y-1]]); falta ver el CI en verde en GitHub. Sigue la fase 2.

## Fases

Cada fase termina en algo que se puede enseñar. No se empieza una sin cumplir el "terminado cuando" de la anterior.

### Fase 0 — Cimientos

1. Node 24 (`.nvmrc`), `npm install` real, versiones fijadas (ver Trampas).
2. `packages/contracts` y `packages/plugin-sdk` compilan; scripts `typecheck`, `lint` y `test` en la raíz.
3. `docker-compose.dev.yml` (por crear): solo Postgres + Redis, en loopback y con puertos que no choquen.
4. `packages/db`: primera migración, con `vector` y el índice GIN de `tsvector` escrito a mano.
5. Esos mismos comandos en `.github/workflows/ci.yml`.

**Terminado cuando:** un clon limpio instala, compila, migra y pasa los tests con comandos documentados.

### Fase 1 — Eco con memoria, simulado

1. Firma HMAC con timestamp, compartida por gateway y api.
2. `apps/api`: `POST /internal/events` → valida → guarda Space, Participant y Message → encola el turno. Dedupe por `messageRef`.
3. Repositorios por Space (`SpaceContext`) y el **test de fuga**: el Space A nunca lee nada del Space B.
4. `apps/worker`: espera a que el chat se calle, candado por Space, router solo con reglas (mención, respuesta, comando).
5. Gateway simulado: escribir como varias personas en varios grupos y ver qué contesta el bot.
6. Respuesta fija, sin LLM: "te leí; tengo N mensajes de este chat".

**Terminado cuando:** dos grupos simulados conversan, el bot calla salvo mención, responde una sola vez a una ráfaga,
un evento repetido no se duplica, y el test de fuga pasa en CI.

### Fase 2 — WhatsApp real

1. `apps/gateway` con la librería elegida: vincular, normalizar mensajes, media a storage, enviar.
2. Estados de cuenta, limitador de salida, candado de sesión y outbox (ADR 0013), **antes** del primer envío real.
3. Pasa los mismos tests de contrato que el simulado.

**Terminado cuando:** en un grupo de prueba solo del dueño responde a menciones, calla en lo demás, sobrevive a un
reinicio sin volver a vincularse y un cierre de sesión avisa en vez de reintentar.

### Fase 3 — Admin mínimo

Login, vincular número (QR o código por SSE), lista de Spaces, aprobar un chat `PENDING`, asignar playbook y pausar.

**Terminado cuando:** se vincula y se activa un grupo sin tocar la terminal.

### Fase 4 — Cerebro

1. `packages/agent`: adaptadores `openai-compatible` y `anthropic`, presupuesto, registro de cada Run.
2. `plugins/core`: `reply`, `deliver`, memoria con procedencia, `search_history`, `schedule`.
3. Consolidación y `/olvida` con simulacro previo (ADR 0009); failover (ADR 0011).
4. Batería de evaluación con chats **ficticios**: cuándo hablar, cuándo callar, intentos de inyección.

**Terminado cuando:** contesta preguntas sobre lo hablado en ese chat, no inventa, respeta el presupuesto y la
batería pasa con el modelo elegido.

### Fase 5 — `trip-planner`

Guardar lugares de enlaces y mensajes → itinerario → resumen diario y recordatorios.

**Terminado cuando:** un grupo real planea un viaje con él durante una semana.

### Fase 6 — `social-studio`

Edición de fotos → caption y hashtags → entrega al chat de salida → reels al final. El procesamiento de media va en
un worker aislado, sin red ni secretos (ADR 0012).

**Terminado cuando:** de las fotos de un grupo sale un post listo en el chat de salida.

### Fase 7 — Versión 0.1 pública

Imágenes, `docker compose up` desde cero, backups y restauración probada, guía de instalación en inglés, revisión de seguridad.

**Terminado cuando:** alguien ajeno al proyecto lo instala siguiendo solo el README.

## Decisiones del dueño y cuándo hacen falta

| Decisión | Antes de | Recomendación |
|---|---|---|
| ADR 0006: cada chat es una caja cerrada | Fase 0, paso 4 (va en el esquema) | **Aceptado** 2026-12-16 |
| ADR 0010: cuándo habla y cómo agrupa mensajes | Fase 1 | **Aceptado** 2026-12-16; construido solo el modo `collect` |
| ADR 0008: licencia | Aceptar contribuciones externas | Apache-2.0 |
| Librería: `whatsapp-web.js` o Baileys | Fase 2 | Baileys: sin Chromium y la usan los dos referentes. Exige un ADR nuevo, porque el 0002 nombra a `whatsapp-web.js` como primer gateway |
| ADR 0012 y 0013: confianza, salud y límites de envío | Fase 2 | Aceptar |
| Número **dedicado** que reciba el código de verificación | Fase 2 | Probar el registro cuanto antes: puede fallar si es VoIP |
| ADR 0007, 0009 y 0011: plugins, memoria, modelos | Fase 4 | Aceptar |
| Proveedor de LLM | Fase 4 | API externa para el agente: el servidor no tiene GPU dedicada. Local solo para tareas ligeras, midiéndolo antes |

## Qué marca el calendario

El código no es lo lento. Lo que no se puede acelerar: conseguir y registrar el número, el calentamiento de un número
nuevo (`GATEWAY_WARMUP_DAYS`, 7 días por defecto) y las pruebas con grupos reales. Por eso el número se gestiona
durante las fases 0 y 1, en paralelo.

## Trampas

- El servidor tiene Node 22 y el repo pide 24. Instalarlo aparte, sin cambiar el Node global que usan otros proyectos.
- El 2026-12-16, el `latest` de Prisma en npm es una **RC** (8.0.0-rc.43): está fijada la 7.10.1; no actualizar a ciegas.

Relacionado: [[setup-inicial]] · [[gateway]] · [[nanoclaw-vs-openclaw]]
