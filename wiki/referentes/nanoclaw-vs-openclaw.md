---
tema: referentes
fecha: 2026-12-11
---

# NanoClaw y OpenClaw frente a Sotto

Fuentes: README, `docs/` y `src/channels/whatsapp.ts` de NanoClaw (repo `nanocoai/nanoclaw`, MIT, activo hoy);
documentación de OpenClaw 2026.12.8 (la instalada en el servidor es la 2026.5.28). Solo lectura, nada ejecutado.

## Qué son

| | NanoClaw | OpenClaw | Sotto |
|---|---|---|---|
| Idea | Asistente personal; cada agente en su contenedor | Gateway de asistente personal, enorme ecosistema | Asistente **callado** en chats de **terceros** |
| Personalizar | **Cambiar el código** (fork + agente de código); "skills over features" | Configuración + plugins + skills | **Playbooks (YAML)** y **plugins** tipados |
| WhatsApp | Baileys | Baileys | whatsapp-web.js hoy; Baileys candidato (ADR 0002) |
| Modelos | Claude Agent SDK por defecto; Codex/Cursor/OpenCode/Ollama por skill | Muchos proveedores, failover | Cualquiera, incluido local (ADR 0005, 0011) |
| Memoria | Archivos Markdown por agente, editables por el agente | Markdown + SQLite híbrido | Postgres con procedencia y confianza (ADR 0009) |
| Para quién | Una persona | Una persona o equipo que confía entre sí | Un operador con **muchos chats que no confían entre sí** |

## 1. Aislamiento

**NanoClaw** aísla a nivel de sistema operativo: contenedor por sesión, solo ve lo montado, no es root, el proyecto
nunca se monta, lista de montajes permitidos fuera del proyecto, E/S de archivos que rechaza symlinks, y un gateway de
credenciales para que el agente nunca tenga las claves. Ofrece tres niveles: *sesión compartida*, *mismo agente con sesiones
separadas* y *agentes separados* (la regla suya: si hay personas distintas, agentes separados, porque la memoria
compartida filtra información).

**OpenClaw** declara un límite de confianza **por gateway**: *no soporta* un agente compartido entre usuarios que no
confían entre sí, y por defecto las herramientas de sesión pueden listar y leer **todas** las sesiones. El sandbox viene apagado.

**Sotto** aísla por datos (`spaceId` + `SpaceContext`). Está más cerca de OpenClaw técnicamente pero con un caso de uso
como el de NanoClaw nivel 3 ("agentes separados"). Por eso ADR 0012 hace explícito qué protege eso y qué no:
- Es suficiente **mientras el agente no pueda ejecutar código**. Regla nueva: sin herramienta de shell/archivos/navegador en v1.
- La media que mandan extraños se procesa (`sharp`/`ffmpeg`) en un trabajador **sandboxeado** sin red ni secretos.
- Las rutas de storage nunca salen de input del usuario (pruebas de `..` y symlinks, como el `AnchoredDir` de NanoClaw).
- Si un cliente exige separación dura: **un despliegue por cliente**.

De NanoClaw tomamos además la separación de *admisión* (¿se admite este chat?) y *autorización de remitente* (¿quién puede
activarme?), con política para remitentes desconocidos y para mensajes ignorados (bloque `access` del playbook).

## 2. Sesiones de WhatsApp

Ambos usan **Baileys**: sin Chromium, sin la sesión de 1,7 GB ni el `SIGILL` que sufrió nuestro wwebJs. Es una señal
fuerte para considerar un gateway Baileys como segundo (o primer) gateway. Baileys no es oficial tampoco: no elimina el riesgo de baneo.

Lo que hacen bien y adoptamos (ADR 0013):
- **Reconectar siempre salvo logout o apagado**, y no iniciar una segunda conexión mientras otra cierra: puede truncar
  `creds.json` y obligar a vincular de nuevo (lección de NanoClaw).
- **Logout:** no reintentar con credenciales viejas (devuelve 401 y arriesga el aviso "no se pueden vincular dispositivos
  ahora"). NanoClaw borra la sesión; nosotros la **movemos a un respaldo** y esperamos a una persona.
- **Un solo dueño por carpeta de sesión** (OpenClaw: candado con PID, `owner_busy`, nunca se reclama solo).
- **Deriva de versión:** Baileys trae una versión de WhatsApp Web que caduca en semanas y WhatsApp la rechaza (405). NanoClaw
  busca la versión vigente (tracker de wppconnect, luego `sw.js`, que da 429) y **nunca** cae a la vieja. Para nosotros:
  versión fijada, registrada, y señal de "cliente desactualizado" en lugar de un bucle.
- **LID:** mapa LID↔teléfono con tres fuentes; los grupos en modo LID conservan los ids LID de participantes; el bot se
  compara contra **todos** sus ids. Coincide con lo que vimos (478 de 489 mensajes del wwebJs eran LID).
- **Verdad de entrega:** solo cuenta como enviado si el proveedor devuelve un id de mensaje; una reacción no prueba nada.
  Envíos durante una reconexión esperan unos segundos y luego fallan como reintentables. Cola de salida offline y caché de
  mensajes enviados para reintentos de cifrado.
- **Caché de metadatos de grupo** (TTL corto) para no consultar al servidor sin parar.
- **Watchdog con dos señales** (tramas de transporte vs mensajes de la aplicación): una cuenta callada pero conectada está sana.
- **Código de emparejamiento por número** además del QR, y el QR remoto necesita un camino fiable porque caduca (lo cubre nuestro admin por SSE).

## 3. Bans

**Hallazgo honesto:** en lo que revisamos, **ninguno de los dos detecta bans ni limita los envíos**. Su postura es de
prevención:
- NanoClaw obliga a elegir **número dedicado o compartido**, advierte de suspensión permanente si es el personal y, en modo
  compartido, el agente solo vive en tu chat contigo mismo y **ignora a todos los demás**.
- OpenClaw recomienda un número separado, tiene salvaguardas de self-chat (sin acuses de lectura) y presencia "escribiendo".
- Sus "rate limits" son de autenticación del gateway, no de envíos a WhatsApp.

Esto es una afirmación basada en lectura y búsquedas de texto en el código y la documentación, no una auditoría
exhaustiva. Por eso **el limitador de salida y la máquina de estados son nuestros** (ADR 0013): topes por chat y globales
con jitter, tope diario, horas de silencio, calentamiento de números nuevos (práctica de la comunidad, no una garantía),
**nunca escribir primero**, estados `LOGGED_OUT`/`RESTRICTED`, reintentos de vinculación limitados a 2 por 24 h, y
número dedicado obligatorio.

## 4. Otras ideas útiles

- **Tareas programadas con "puerta de script"** (NanoClaw): no despertar al agente si no hay trabajo. Ya está en ADR 0010 (`hasWork()`).
- **Transcribir notas de voz antes de decidir si mencionan al bot** (OpenClaw). Candidato: observer opcional de voz a texto
  (hay un proyecto `tts-stt` en el servidor del dueño); sin decidir.
- **Plantillas de agente** (NanoClaw): equivalen a nuestros playbooks de ejemplo.
- **Troceo a ~4000 caracteres, conversión de Markdown y notas de voz con la leyenda en mensaje aparte** (OpenClaw): al gateway.

## 5. Qué no copiar

- "Personalizar = cambiar el código" y un fork por usuario: nosotros queremos configuración (playbooks) y plugins revisados.
- Memoria en Markdown editable por el agente; búsqueda de sesiones entre agentes por defecto; contenedor por chat.
- Telemetría/cuenta de portal: nuestro principio es auto-alojado sin cuentas externas.

## 6. Qué nos diferencia (y dónde podemos perder)

Diferencia: **callado por defecto** (estructural, no de prompt), **muchos chats de terceros con aislamiento**, **playbooks**
declarativos, **plugins** tipados con permisos por rol, costo controlado y **cualquier LLM**. Riesgo: sin contenedor por
chat, nuestra seguridad depende de las invariantes de ADR 0012 y de tests de fuga entre Spaces; y los dos referentes ya
tienen comunidad y muchos canales. Competimos en el nicho, no en amplitud.

Relacionado: [[referentes]] · [[gateway]] · [[2026-12-11-revision-nanoclaw-openclaw]]
