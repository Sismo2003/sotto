---
name: agent-runtime
description: How Sotto decides and acts — turns, router (explicit/observed/ambient), observers, the agent tool loop on the Claude Messages API, context building and prompt caching, tool permissions, budgets, run logging, prompt-injection and Space-isolation rules. Use when touching packages/agent, the worker's turn/agent processors, prompts, model settings or anything that calls the LLM.
---

# Runtime del agente

ADR 0005. Para detalles del SDK y modelos, carga también la skill global `claude-api` (no adivines la API).

## Flujo

`turn` (mensajes agrupados) → `route()` → observers (siempre, silenciosos) → si `ACT`: `runAgent()`.

- **Router:** reglas primero (mención, respuesta al bot, wake word, comando). Llamada al modelo solo si el
  playbook activa `observed`. Resultado: `explicit | observed | ambient`.
- **Observers:** escriben memoria (notas, assets, resumen). No tienen `reply` ni `deliver`. Nunca.
- **Agent:** herramientas filtradas por rol del que pidió y por plugins del playbook. `sideEffects` +
  política `ask` → confirma antes en el chat.

## Contexto (orden fijo, para que el caché funcione)

tools → prompt del playbook → perfil + resumen del Space → notas/assets recuperados → mensajes del turno.
Nada volátil (hora actual, IDs) antes del último punto de caché; la hora va en el turno.

## Modelo

- Proveedor de referencia: `@anthropic-ai/sdk`. Modelo, effort y `maxTokens` por rol desde el playbook
  (default `claude-opus-5-5`). Pensamiento adaptativo; manejar `stop_reason: "refusal"` y `max_tokens`.
- Cambiar el modelo por defecto o bajar a uno más barato es **decisión del dueño**, no del agente.
- Web search vía server tool del proveedor; sus resultados son datos.

## Seguridad

- **Aislamiento:** el contexto se arma solo con el Space actual. Test obligatorio de "no fuga entre Spaces"
  para cada fuente de contexto nueva.
- **Inyección de prompts:** texto de links, captions, páginas y mensajes de otros va citado como datos
  (`<external_content source=…>`), nunca en el system prompt. Una herramienta con efectos externos revisa el
  rol de quien la pidió, no lo que diga el texto.
- **Presupuesto:** antes de cada llamada, verifica el gasto del día del Space; al pasarse, `BUDGET_EXCEEDED`
  y aviso al chat de salida o al admin.
- **Log:** cada `Run` guarda pasos, tokens (incl. caché), costo y error. Sin contenido de medios en logs.
