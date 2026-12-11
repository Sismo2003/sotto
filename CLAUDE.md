# Sotto — reglas del proyecto

Para cualquier agente que trabaje en este repo. Empieza por `handoff.md` y `docs/architecture.md`; las guías
por área están en `.claude/skills/` (carga `workflow` y la del área que toques).

## Qué es

Asistente de IA self-hosted que vive dentro de grupos de WhatsApp, guarda un contexto aislado por chat
(**Space**) y actúa cuando se le pide. **Open source** (Apache-2.0): todo lo que se commitea es público.

## Reglas que no se rompen

- **Aislamiento por Space** (ADR 0006): nada lee ni escribe entre chats sin vínculo explícito y test.
- **Callado por defecto:** los observers nunca hablan; responder requiere trigger explícito o un playbook que lo permita.
- **El gateway es lo único que importa `whatsapp-web.js`** (ADR 0002). El core solo ve `@sotto/contracts`.
- **Toda llamada al LLM pasa por `packages/agent`** (presupuesto, log, aislamiento, contenido externo como datos).
- **No inventar datos** (precios, horarios, lugares): ni en el código, ni en los prompts, ni en lo que diga el bot.
- Cambiar una decisión de `docs/adr/` = escribir un ADR nuevo, no editar el aceptado.

## Código

- TypeScript, Node 24, ES modules, npm workspaces (`apps/*`, `packages/*`, `plugins/*`).
- **El nombre del proyecto vive en `project.json`** (y `BRAND` en `@sotto/contracts` para el código). No lo
  escribas a mano en código nuevo: usa `BRAND.name` / `BRAND.slug`. Para renombrar: `npm run rename -- <NuevoNombre>`.
- Zod es la fuente única de validación, tipos y schemas de herramientas.
- Fechas: guardar UTC; mostrar en `Space.timezone` con Luxon.
- Docs públicos (`README`, `docs/`, `CONTRIBUTING`) en **inglés**; skills, wiki y handoff en español.

## Git y secretos

- Repo **público**. Nunca: `.env`, llaves, sesiones de WhatsApp, `data/`, chats exportados, fotos reales,
  números o IDs de grupo reales, ni datos del servidor del dueño (IPs, dominios privados, puertos).
- `git push`, PRs y cambios de remoto **solo con autorización explícita** del dueño, cada vez (skill `git-workflow`).
- **Nunca** añadas `Co-Authored-By` ni otra atribución a una IA en commits o PRs.
