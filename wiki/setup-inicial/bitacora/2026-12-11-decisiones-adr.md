---
tema: setup-inicial
fecha: 2026-12-11
---

# Decisiones del dueño sobre los ADR

## Qué se hizo

Ronda de decisiones con el dueño. Aceptados 0001–0005 (0002 y 0005 reescritos según lo pedido). 0006–0008 siguen
en `proposed` hasta que el dueño los entienda y confirme.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| 0001 TypeScript + npm workspaces: aceptado | usuario | Le gusta el stack |
| 0002 gateways enchufables y simultáneos | usuario | Añadir canales futuros sin tocar el core |
| 0003 Postgres + Prisma, siempre Prisma | usuario | Prisma para todo cambio de esquema |
| 0004 Redis + BullMQ: aceptado | usuario | — |
| 0005 sin proveedor fijo: `openai-compatible` (Ollama, MiniMax…) + `anthropic` | usuario | Que cada usuario use el proveedor que le convenga, incluso local |
| Nombre: se queda Sotto | usuario | Provisional; hay `npm run rename` |
| Número del bot: variable `BOT_PHONE_NUMBER` | usuario | Lo entrega después |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| Cambios en contrato, Prisma y `.env.example` | Solo escritos; **sin compilar** (aún no hay `npm install` del monorepo) |

**Lo que NO está verificado:** que `tsc` y `prisma validate` pasen con los cambios.

## Siguiente paso

Explicar 0006–0008 al dueño y cerrarlos. Luego Fase 1 (cimientos).

---
Relacionado: [[setup-inicial]] · [[gateway]]
