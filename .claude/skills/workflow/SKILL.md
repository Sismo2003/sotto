---
name: workflow
description: How to approach any non-trivial task in Sotto — understand before editing, respect Space isolation and "quiet by default", plan, minimal-scope edits, verify, document and summarize. Use for any implementation, bug fix, plugin, playbook, refactor or deploy task in this repo.
---

# Cómo trabajar en Sotto

Proceso, no dominio: carga además la skill del área (ver `.claude/skills/README.md`).

1. **Entender.** Lee `handoff.md`, `docs/architecture.md` y los ADR que toquen tu cambio. Lee el archivo
   completo antes de editarlo. Los otros proyectos del dueño son referencia de convenciones, no la verdad de este.
2. **Razonar.** Di la causa antes del arreglo. Si hay una disyuntiva real, di qué elegirías y por qué.
   Si contradice un ADR aceptado, no lo cambies en silencio: propone un ADR nuevo.
3. **Las dos reglas que no se rompen:**
   - **Aislamiento por Space.** Nada lee ni escribe entre chats sin un vínculo explícito y un test.
   - **Callado por defecto.** Los observers no hablan; solo responde un trigger explícito o un playbook que lo permita.
4. **Planear** lo que toque varios paquetes: contrato (`packages/contracts`) → productor → consumidor → admin.
5. **Alcance justo.** No refactorices ni renombres de paso. Sigue el patrón existente.
6. **Completo.** Contrato + schema + migración + código + test + doc. Nada a medias.
7. **No inventes datos** (precios, horarios, lugares, resultados de pruebas). En prompts, el bot tampoco.
8. **Costos.** Todo lo que llame al modelo pasa por `packages/agent` (budget, logging). Nunca un `fetch` suelto al LLM.
9. **Verificar.** Tipos, lint y tests de los workspaces tocados; en UI, correr la app (claro/oscuro, móvil/escritorio).
   Di qué verificaste y qué no.
10. **Documentar** con `bitacora` y actualiza `handoff.md`. Un cambio de arquitectura → ADR.
11. Commit y push solo si se piden (`git-workflow`).
