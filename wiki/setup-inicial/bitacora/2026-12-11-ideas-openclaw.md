---
tema: setup-inicial
fecha: 2026-12-11
---

# Ideas de OpenClaw llevadas al diseño

## Qué se hizo

Estudio de la documentación de OpenClaw (instalada 2026.5.28 y la más nueva 2026.12.8, descargada solo para leerla)
y traslado de lo útil al diseño de Sotto. Nada de código de OpenClaw: solo ideas, adaptadas al aislamiento por Space.

- ADR nuevos 0009 (memoria con procedencia y olvido verificable), `0010` (manejo de turnos: modos de cola,
  eventos ambientales, texto final privado, contexto pendiente) y `0011` (roles de modelo, failover, compactación, auditoría).
  Los tres quedan en `proposed`.
- `docs/architecture.md` §4, §5, §7, §10 reescritos y §13 nuevo ("Prior art"); `docs/privacy.md` nuevo.
- `packages/contracts/src/playbook.ts`: `queueMode`, `pendingContextMessages`, `activation`, `mentionPatterns`,
  `visibleReplies`, bloque `memory`, bloque `safety.loopProtection`, `audit`, rol `decision`, `fallbacks`, `compaction`.
- `packages/db/prisma/schema.prisma`: procedencia y confianza en `Note`, `ForgetTombstone`, `AuditEvent`,
  `Message.trigger`, `Participant.isBot/phone`, `Run.role/fallbackFrom/compacted`, `Job.cron`, `Space.compactions`,
  `Account.defaultPlaybookId`.
- `packages/plugin-sdk`: `ctx.history`, `ctx.decide`, `standingOrders`; notas con `trust`/`author`.
- `.env.example` (embeddings, tope global de runs) y las skills `agent-runtime` y `db-migrations`.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| Procedencia en la escritura, no escaneo posterior de memoria | agente (propuesto) | Un miembro cualquiera no debe poder fijar "hechos" |
| Texto final del modelo privado; solo habla vía herramienta | agente (propuesto) | Modelos pequeños/locales sueltan texto; refuerza "callado por defecto" |
| Rol `decision` con salida tipada | agente (propuesto) | Es lo que mejor hacen los modelos pequeños (router/observers) |
| Auditoría solo con metadatos | agente (propuesto) | No duplicar contenido privado de los chats |
| No copiar: memoria en Markdown editable, búsqueda entre sesiones, skills de terceros | agente | Chocan con ADR 0006 y 0007 |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| `schema.prisma` | `prisma validate` (Prisma 6.19, `DATABASE_URL` de prueba) → válido |
| `playbook.ts` y `channel.ts` | `tsc --strict` contra Zod 4.6 sin errores; `Playbook.parse` aplica los valores por defecto; `social-studio.yaml` y `trip-planner.yaml` siguen siendo válidos |
| `plugin-sdk` | `tsc --strict`: solo falla por falta de `@types/node` en la carpeta de prueba (`Buffer`), no por el diseño |

**Lo que NO está verificado:** que el monorepo compile con `npm install` real; la migración SQL (índice GIN de `tsvector`);
nada de lo diseñado está implementado (cola, consolidación, failover, olvido). Los ADR 0009–0011 no los ha aceptado el dueño.

## Trampas descubiertas

- Con Zod 4, `.default({})` sobre un objeto cuyos campos tienen valor por defecto **no compila**; hay que usar `.prefault({})`.
  Ya fallaba en el borrador original; se corrigió en todo `playbook.ts`.
- Prisma no genera índices GIN ni columnas `tsvector` generadas: van a mano en el SQL de la migración.
- La búsqueda de sesiones de OpenClaw ve todo por defecto (entre agentes): lo contrario de lo que queremos.

## Siguiente paso

El dueño acepta o ajusta 0006–0011. Luego Fase 1 (cimientos) con estas piezas ya en el contrato y el esquema.

---
Relacionado: [[setup-inicial]] · [[2026-12-11-decisiones-adr]] · [[gateway]]
