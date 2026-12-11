---
name: plugins
description: How to write or change a Sotto plugin (tools, observers, jobs, typed state, admin panel) with @sotto/plugin-sdk, and how to write a playbook YAML. Use when creating or editing anything under plugins/, playbooks/, packages/plugin-sdk, or when adding a capability for a use case (social media, trips, etc.).
---

# Plugins y playbooks

ADR 0007. Capacidad nueva = plugin (código). Comportamiento nuevo = playbook (YAML). Antes de escribir código,
pregúntate si basta con un playbook.

## Plugin

```
plugins/<id>/
├── package.json        # "@sotto/plugin-<id>"
├── src/index.ts        # export default definePlugin({...})
├── src/tools/*.ts      # una herramienta por archivo
├── src/observers/*.ts
├── src/jobs/*.ts
├── prisma/<id>.prisma  # estado tipado (opcional), con spaceId
├── test/
└── README.md           # tabla de tools/observers/jobs, como los existentes
```

- Solo usa `SpaceContext` (ya está acotado al Space). Nunca importes `@sotto/db` ni leas `process.env` dentro
  del plugin: la config llega validada por su schema Zod.
- `description` de cada tool se escribe para el modelo: qué hace, cuándo usarla, qué devuelve, límites.
- Inputs con Zod estricto; outputs pequeños (IDs de assets, no binarios).
- `permission` y `sideEffects` declarados con honestidad. Todo lo que cuesta dinero o sale del sistema es `sideEffects: true`.
- Jobs pesados (video, muchas imágenes) van a la cola `media`; la tool encola y responde "en eso".
- Tests: unidad de cada tool con un `SpaceContext` falso + un test de aislamiento si guarda estado.
- Sin assets con copyright (música, fuentes, plantillas): solo con licencia libre y su atribución.

## Playbook

- YAML validado por `packages/contracts/src/playbook.ts`. Copia el ejemplo más cercano de `playbooks/`.
- El prompt describe rol, tono, cuándo hablar y qué no inventar. No pegues ahí reglas que el código ya garantiza.
- Sin secretos ni datos personales: lo específico de un cliente o familia va en el Space (admin), no en el repo.
