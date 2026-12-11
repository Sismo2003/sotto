---
tipo: bitacora
tema: setup-inicial
fecha: 2026-12-11
---

# Nombre: Sotto, en una sola fuente

Tema: [[setup-inicial]]

## Qué se hizo

- El proyecto pasó de "Boti" a **Sotto** (de *sotto voce*, "en voz baja": habla solo cuando le toca).
- El nombre vive en `project.json` (`name`, `slug`). Para el código, `BRAND` en `packages/contracts/src/brand.ts`;
  el playbook toma de ahí el nombre de la persona y la palabra para llamarlo.
- `scripts/rename-project.sh` (`npm run rename -- <Nombre>`) cambia nombre, slug, scope npm (`@slug/*`),
  contenedores, base de datos y docs en todo el repo. Se usó para este mismo cambio.

## Decisiones y de quién fueron

| Decisión | De quién |
|---|---|
| Nombre Sotto | Dueño |
| Nombre en una sola fuente + script de renombrado | Dueño (pedido), forma concreta del agente |

## Pendiente

- El script no cambia el nombre de la carpeta local, el repo de GitHub, paquetes ya publicados en npm ni
  volúmenes de Docker existentes.
- Logo: opción A (burbuja con ojos) elegida; falta darle personalidad.
