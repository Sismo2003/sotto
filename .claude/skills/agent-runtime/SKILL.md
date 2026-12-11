---
name: agent-runtime
description: How Sotto decides and acts — turns, router (explicit/observed/ambient), observers, the agent tool loop on the Claude Messages API, context building and prompt caching, tool permissions, budgets, run logging, prompt-injection and Space-isolation rules. Use when touching packages/agent, the worker's turn/agent processors, prompts, model settings or anything that calls the LLM.
---

# Runtime del agente

ADR 0005. Para detalles del SDK y modelos, carga también la skill global `claude-api` (no adivines la API).

## Flujo

`turn` (mensajes agrupados) → `route()` → observers (siempre, silenciosos) → si `ACT`: `runAgent()`.

- **Router:** reglas primero (mención, respuesta al bot, wake word, comando). Llamada al modelo (rol
  `decision`, salida tipada) solo si el playbook activa `observed`. Resultado: `explicit | observed | ambient`.
  Mensajes `ambient` = *room events*: alimentan observers y el contexto pendiente, nunca una respuesta (ADR 0010).
- **Cola:** un run por Space + tope global. Modo `collect` por defecto; `steer`/`followup`/`interrupt` por playbook.
- **Texto final privado:** con `visibleReplies: message_tool` el modelo solo habla llamando `core.reply/deliver`.
- **Observers:** *preparan* notas (`EPISODIC`+`UNVERIFIED`) con procedencia. No tienen `reply` ni `deliver`. Nunca.
  Ascender una nota a `CURATED`/`TRUSTED` solo lo hace el runtime (rol ≥ `memory.minRoleToPromote` o confirmación),
  nunca el modelo por sí solo (ADR 0009). Una nota `UNVERIFIED` se muestra citada con su autor, jamás como hecho.
- **La memoria nunca bloquea una respuesta:** recall y flush con timeout y respaldo.
- **Failover y compactación (ADR 0011):** `fallbacks` por rol; compacta al ~80 % del contexto tras un *memory flush*,
  sin separar pares tool-call/resultado. Tool calls mal formadas: un reintento con el error y se aborta sin efectos.
- **Tareas programadas:** primero `hasWork()` determinista; sin trabajo no se llama al modelo.
- **Auditoría:** solo metadatos (`AuditEvent`); nunca texto de mensajes, prompts ni argumentos de tools.
- **Agent:** herramientas filtradas por rol del que pidió y por plugins del playbook. `sideEffects` +
  política `ask` → confirma antes en el chat.

## Contexto (orden fijo, para que el caché funcione)

tools → prompt del playbook → perfil + resumen del Space → notas/assets recuperados → mensajes del turno.
Nada volátil (hora actual, IDs) antes del último punto de caché; la hora va en el turno.

## Modelo

- Sin proveedor fijo (ADR 0005): adapters `openai-compatible` (Ollama, MiniMax, vLLM, OpenRouter…) y
  `anthropic`. Proveedor y modelo salen de config (`LLM_*`) y del playbook (`default` o `<proveedor>:<modelo>`);
  nunca escribas un nombre de modelo en el código. Maneja `refusal`/`max_tokens` y tool calls mal formadas
  (modelos pequeños). Las capacidades del modelo (tools, visión) se declaran en config.
- Elegir o abaratar el modelo es **decisión del dueño**, no del agente.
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
