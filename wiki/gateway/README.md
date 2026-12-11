---
tipo: tema
estado: en-curso
---

# gateway

Todo lo operativo de hablar con WhatsApp (y, más adelante, otros canales): cómo funciona el contenedor
`wwebJs` que ya corre en producción, qué configuración no se puede olvidar y cómo se arreglan los fallos conocidos.

## Estado actual

`apps/gateway` solo tiene README: **aún no hay código**. Se construirá a partir del `wwebJs` del dueño
(ver [[referencia-wwebjs]]) cumpliendo el contrato de `packages/contracts` (ADR 0002: gateways enchufables que conviven).

## Notas

- [[referencia-wwebjs]] — cómo está montado el wwebJs real: stack, Dockerfile, flags de Chromium, API, eventos y qué se reutiliza
- [[solucion-de-errores]] — documento vivo: síntoma → causa → arreglo. **Añade aquí cada fallo nuevo.**
- [[checklist-configuracion]] — lo que siempre hay que tener en cuenta antes de levantar un gateway

## Entradas de bitácora

- [[2026-12-11-analisis-wwebjs]] — lectura del wwebJs de producción y de sus incidentes; qué se documentó y qué no se verificó

## Ver también

- [[nanoclaw-vs-openclaw]] — cómo resuelven sesiones y bans otros proyectos; ADR 0013 (salud del gateway y limitador)

## Decisiones clave

- Gateways enchufables y simultáneos (ADR 0002). El número del bot sale de `BOT_PHONE_NUMBER` (variable de entorno).
- La sesión de WhatsApp del wwebJs viejo **no se reutiliza**: el bot nuevo usa otro número y se vincula desde cero.
