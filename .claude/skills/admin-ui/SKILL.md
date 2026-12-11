---
name: admin-ui
description: Conventions for the Sotto web admin (apps/admin, React 19 + Vite + Tailwind 4 + Zustand) — layout, stores, forms, i18n, theming, tables, skeletons and the Apple HIG / liquid-glass look. Use when reading or editing anything under apps/admin.
---

# Admin — Sotto

React 19 + Vite, `base: "/admin/"`, `react-router`, Zustand (un store por área), `react-hook-form` + Zod
(los mismos schemas de `@sotto/contracts`), cliente HTTP con cookie httpOnly y el envelope del backend.

```
apps/admin/src/
├── app/{layouts,navigation,pages,router}
├── components/{ui,shared}
├── stores/, hooks/, utils/, i18n/{en,es}.json, styles/
```

- Estilo Apple HIG + `apple-liquid-glass`. Solo tokens del tema (`--sotto-*`), nunca colores fijos.
  Todo funciona en claro y oscuro y sin errores de contraste.
- Inglés por defecto, español como segunda lengua; ningún literal en componentes (todo en `i18n/`).
- Cargas con `Skeleton`, nunca "Loading…". Tablas: búsqueda, orden, paginación en servidor, estado vacío útil.
- Funciona en celular (vas a configurar el bot desde el teléfono): probar a 360–430 px.
- Datos de chats son sensibles: nada de contenido de mensajes en `console.log` ni en URLs.
- Meta: 0 errores y 0 warnings de ESLint y consola limpia en lo que toques.
- Algo que depende de algo no construido: deshabilitado con una nota `INTEGRATION(nombre)`, nunca fingido.
