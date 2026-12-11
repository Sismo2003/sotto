---
name: apple-liquid-glass
description: "Apple Liquid Glass / glassmorphic design system for React + Tailwind CSS — component patterns, tokens, and rules for translucent, blurred, HIG-inspired UI. Use whenever the user asks for glassmorphic/translucent components, mentions \"Liquid Glass\", \"Apple-style design\", \"macOS/iOS look\", or wants premium-looking cards, tables, buttons, modals, dashboards, or KPIs with a frosted-glass finish, in ANY project (not project-specific)."
risk: low
source: user
date_added: "2026-07-17"
---

# Apple Liquid Glass Design System Skill

## Overview

Este skill especializa a Claude en la creación de interfaces modernas con el efecto **Liquid Glass** de Apple, replicando los estándares de diseño del Human Interface Guidelines (HIG). Proporciona patrones, componentes base y especificaciones técnicas para construir interfaces visuales impactantes en React usando Tailwind CSS.

This is a **global, cross-project** skill — it applies regardless of which repo/codebase is active. If the current project already defines its own liquid-glass tokens/components (check for a `ui` skill or a `glass.js`/`glass.ts` module under the project's UI folders before inventing new markup), prefer and reuse those project-specific tokens instead of the generic ones below — they exist specifically to stay consistent with that app's Theme Customizer / dark-mode system. Fall back to this skill's patterns when the project has no existing glass system yet.

## Cuándo Usar Este Skill

Activa este skill cuando:
- El usuario solicita componentes con estilo "glassmorphic" o "translúcido"
- Se menciona "Liquid Glass", "efecto Apple", o "diseño macOS/iOS"
- Se pide crear tablas, cards, botones, selectores con un acabado premium y moderno
- Se necesitan dashboards o interfaces con KPIs, gráficas con aspecto profesional
- El usuario quiere componentes visuales inspirados en Apple Design System

## Principios Fundamentales

### 1. Física de Materiales Multi-capa
```
┌─────────────────────────────────────┐
│ Capa 1: Fondo Degradado (Base)      │ ← Proporciona contexto visual
│ ┌──────────────────────────────────┐ │
│ │ Capa 2: Desenfoque (Backdrop)   │ │ ← Crea profundidad mediante refracción
│ │ ┌─────────────────────────────────┤ │
│ │ │ Capa 3: Contenido + Bordes      │ │ ← Especular highlights + texto
│ │ │ Luces: border-t/l blanco/20     │ │ ← Simulan reflejo de luz
│ │ │ Sombras: border-b/r negro/10    │ │ ← Simulan profundidad
│ │ └─────────────────────────────────┤ │
│ └──────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 2. Colores y Opacidades
- **Fondo de vidrio (claro):** `bg-white/10` con `backdrop-blur-xl`
- **Fondo de vidrio (oscuro):** `bg-black/30` con `backdrop-blur-2xl`
- **Borde superior/izquierdo:** `border-white/20` (claro) o `border-white/10` (oscuro)
- **Borde inferior/derecho:** `border-black/20` (claro) o `border-black/10` (oscuro)
- **Sombra:** `shadow-2xl shadow-black/10` para profundidad sutil

### 3. Restricción de Legibilidad (WCAG AA)
- **Siempre** verificar contraste 4.5:1 para texto pequeño
- Usar `text-white` en fondos oscuros o `text-gray-900` en fondos claros
- Si el contenido es denso o el fondo caótico, añadir un `bg-black/20` o `bg-white/40` detrás del texto
- **Nunca** permitir que el desenfoque comprometa la legibilidad

### 4. Interactividad y Animaciones
- Transiciones: `transition-all duration-200`
- Hover: ligero aumento de opacidad o escala (`hover:scale-[1.02]`)
- Active/Press: pequeño "press-down" (`active:scale-[0.98]`)
- Degradados dinámicos en hover para retroalimentación visual

---

## Token Design System

| Token | Claro | Oscuro | Uso |
|-------|-------|--------|-----|
| **Glass BG** | `bg-white/10` | `bg-black/30` | Fondo base de componentes |
| **Glass Blur** | `backdrop-blur-xl` | `backdrop-blur-2xl` | Desenfoque de vidrio |
| **Border Light** | `border-white/20` | `border-white/10` | Borde superior y lateral |
| **Border Dark** | `border-black/20` | `border-black/10` | Borde inferior y sombra |
| **Accent Hover** | `hover:bg-white/15` | `hover:bg-white/5` | Estado hover |
| **Shadow** | `shadow-xl shadow-black/10` | `shadow-2xl shadow-black/20` | Profundidad |
| **Rounded** | `rounded-2xl` (cards), `rounded-lg` (input) | Mantener consistencia | Radio de esquinas |

---

## Biblioteca de Componentes

### 1. AppleGlassCard (Contenedor Base)

```jsx
export const AppleGlassCard = ({ 
  children, 
  className = '',
  interactive = true,
  hasGradient = false 
}) => {
  return (
    <div className={`
      relative overflow-hidden rounded-2xl
      border border-white/20 bg-white/10
      shadow-xl backdrop-blur-xl
      transition-all duration-300
      ${interactive ? 'hover:bg-white/15 cursor-pointer' : ''}
      dark:border-white/10 dark:bg-black/30
      dark:shadow-2xl dark:shadow-black/20
      ${className}
    `}>
      {/* Gradiente interno simulado */}
      <div className="pointer-events-none absolute -inset-px rounded-2xl 
        bg-gradient-to-br from-white/20 via-transparent to-transparent" />
      
      {/* Borde especular (Specular Highlight) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-px 
        bg-gradient-to-r from-white/40 via-white/20 to-transparent" />
      
      <div className="relative z-10">{children}</div>
    </div>
  );
};
```

**Uso:**
```jsx
<AppleGlassCard>
  <h3 className="text-lg font-semibold text-white">Contenido</h3>
  <p className="text-sm text-white/70">Descripción</p>
</AppleGlassCard>
```

---

### 2. AppleGlassButton (Botón Interactivo)

```jsx
export const AppleGlassButton = ({ 
  label, 
  onClick, 
  variant = 'default',
  size = 'md',
  disabled = false,
  className = '' 
}) => {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base'
  };

  const variantClasses = {
    default: 'border border-white/30 bg-white/10 hover:bg-white/20',
    primary: 'border border-white/40 bg-gradient-to-br from-white/20 to-white/10 hover:from-white/30 hover:to-white/20',
    secondary: 'border border-white/15 bg-black/20 hover:bg-black/30'
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        relative overflow-hidden rounded-full font-medium
        shadow-md backdrop-blur-md
        transition-all duration-200
        hover:scale-[1.02] active:scale-[0.98]
        disabled:opacity-50 disabled:cursor-not-allowed
        dark:border-white/15 dark:bg-white/5
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${className}
      `}
    >
      <span className="relative z-10">{label}</span>
      
      {/* Brillo interno */}
      <div className="pointer-events-none absolute inset-0 
        bg-gradient-to-b from-white/20 to-transparent" />
    </button>
  );
};
```

**Uso:**
```jsx
<AppleGlassButton label="Acción" onClick={() => {}} variant="primary" />
<AppleGlassButton label="Secundario" variant="secondary" size="sm" />
```

---

### 3. AppleGlassPill (Etiqueta/Badge)

```jsx
export const AppleGlassPill = ({ 
  label, 
  onClose = null,
  color = 'neutral',
  className = '' 
}) => {
  const colorClasses = {
    neutral: 'from-gray-400/20 to-gray-500/10 border-gray-500/20',
    blue: 'from-blue-400/20 to-blue-500/10 border-blue-500/20',
    green: 'from-green-400/20 to-green-500/10 border-green-500/20',
    red: 'from-red-400/20 to-red-500/10 border-red-500/20',
    purple: 'from-purple-400/20 to-purple-500/10 border-purple-500/20'
  };

  return (
    <div className={`
      relative inline-flex items-center gap-2
      rounded-full border px-3 py-1.5 text-xs font-medium
      bg-gradient-to-r ${colorClasses[color]}
      backdrop-blur-md shadow-sm
      transition-all duration-200
      hover:scale-[1.02]
      ${className}
    `}>
      <span className="relative z-10 text-white/90">{label}</span>
      {onClose && (
        <button
          onClick={onClose}
          className="relative z-10 ml-1 text-white/60 hover:text-white"
        >
          ✕
        </button>
      )}
    </div>
  );
};
```

**Uso:**
```jsx
<AppleGlassPill label="Filtro Activo" color="blue" onClose={() => {}} />
```

---

### 4. AppleGlassInput (Campo de Entrada)

```jsx
export const AppleGlassInput = ({ 
  placeholder = 'Escribe aquí...',
  value,
  onChange,
  type = 'text',
  className = ''
}) => {
  return (
    <div className="relative">
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`
          w-full px-4 py-2.5 rounded-lg
          border border-white/20 bg-white/10
          backdrop-blur-md shadow-sm
          text-white placeholder-white/50
          transition-all duration-200
          focus:outline-none focus:border-white/40 focus:bg-white/15
          focus:ring-2 focus:ring-white/10
          dark:border-white/10 dark:bg-black/30
          dark:focus:bg-black/40
          ${className}
        `}
      />
      {/* Brillo superior */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-px 
        bg-gradient-to-r from-white/20 via-white/10 to-transparent rounded-t-lg" />
    </div>
  );
};
```

---

### 5. AppleGlassSelect (Selector Dropdown)

```jsx
import { useState } from 'react';

export const AppleGlassSelect = ({
  options,
  value,
  onChange,
  placeholder = 'Selecciona...',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative w-full">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`
          w-full px-4 py-2.5 rounded-lg
          border border-white/20 bg-white/10
          backdrop-blur-md shadow-sm
          text-white text-left
          transition-all duration-200
          hover:bg-white/15
          focus:outline-none focus:border-white/40 focus:ring-2 focus:ring-white/10
          flex items-center justify-between
          dark:border-white/10 dark:bg-black/30
          ${className}
        `}
      >
        <span>{value || placeholder}</span>
        <span className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {isOpen && (
        <div className={`
          absolute top-full mt-2 w-full z-50
          rounded-lg border border-white/20 bg-white/10
          backdrop-blur-xl shadow-xl
          overflow-hidden
          dark:border-white/10 dark:bg-black/40
        `}>
          {options.map((option) => (
            <button
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className="w-full px-4 py-2.5 text-left text-white/90
                hover:bg-white/10 transition-colors
                first:rounded-t-lg last:rounded-b-lg"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
```

---

### 6. AppleGlassTable (Tabla de Datos)

```jsx
export const AppleGlassTable = ({
  columns,
  data,
  className = ''
}) => {
  return (
    <div className={`
      overflow-hidden rounded-2xl border border-white/20 
      bg-white/10 backdrop-blur-xl shadow-xl
      dark:border-white/10 dark:bg-black/30
      ${className}
    `}>
      <div className="overflow-x-auto">
        <table className="w-full">
          {/* Header */}
          <thead>
            <tr className="border-b border-white/10 bg-gradient-to-r 
              from-white/10 to-transparent">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-6 py-3 text-left text-sm font-semibold 
                    text-white/90"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          {/* Body */}
          <tbody>
            {data.map((row, idx) => (
              <tr
                key={idx}
                className="border-b border-white/5 
                  hover:bg-white/10 transition-colors
                  last:border-b-0"
              >
                {columns.map((col) => (
                  <td
                    key={`${idx}-${col.key}`}
                    className="px-6 py-4 text-sm text-white/80"
                  >
                    {row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
```

**Uso:**
```jsx
<AppleGlassTable
  columns={[
    { key: 'name', label: 'Nombre' },
    { key: 'status', label: 'Estado' }
  ]}
  data={[
    { name: 'Producto A', status: 'Activo' },
    { name: 'Producto B', status: 'Inactivo' }
  ]}
/>
```

---

### 7. AppleGlassKPI (Indicador de Rendimiento)

```jsx
export const AppleGlassKPI = ({
  label,
  value,
  unit = '',
  trend = null, // { direction: 'up'|'down', percentage: number }
  icon = null,
  className = ''
}) => {
  return (
    <AppleGlassCard className={`text-center ${className}`}>
      {icon && <div className="mb-3 flex justify-center text-3xl">{icon}</div>}
      
      <p className="mb-2 text-sm font-medium text-white/70">{label}</p>
      
      <div className="flex items-baseline justify-center gap-1">
        <span className="text-3xl font-bold bg-gradient-to-br 
          from-white via-white/80 to-white/60 bg-clip-text text-transparent">
          {value}
        </span>
        {unit && <span className="text-lg text-white/60">{unit}</span>}
      </div>

      {trend && (
        <div className={`mt-3 flex items-center justify-center gap-1 text-sm 
          font-semibold ${trend.direction === 'up' ? 'text-green-400' : 'text-red-400'}`}>
          <span>{trend.direction === 'up' ? '↑' : '↓'}</span>
          <span>{trend.percentage}%</span>
        </div>
      )}
    </AppleGlassCard>
  );
};
```

**Uso:**
```jsx
<AppleGlassKPI
  label="Ingresos"
  value="$12,450"
  icon="📈"
  trend={{ direction: 'up', percentage: 15 }}
/>
```

---

### 8. AppleGlassChart (Gráfica / Visualización de Datos)

```jsx
export const AppleGlassChart = ({
  title,
  children,
  className = ''
}) => {
  return (
    <AppleGlassCard className={`${className}`}>
      {title && (
        <h3 className="mb-4 text-lg font-semibold text-white">{title}</h3>
      )}
      
      <div className="relative">
        {/* Gradiente de fondo sutil para gráficas */}
        <div className="pointer-events-none absolute inset-0 
          bg-gradient-to-t from-white/5 via-transparent to-transparent rounded-lg" />
        
        <div className="relative z-10">
          {children}
        </div>
      </div>
    </AppleGlassCard>
  );
};
```

**Uso con Recharts:**
```jsx
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from 'recharts';

<AppleGlassChart title="Tendencia de Ventas">
  <LineChart width={400} height={300} data={data}>
    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
    <XAxis stroke="rgba(255,255,255,0.5)" />
    <YAxis stroke="rgba(255,255,255,0.5)" />
    <Line type="monotone" dataKey="value" stroke="#fff" dot={false} />
  </LineChart>
</AppleGlassChart>
```

---

### 9. AppleGlassNavbar (Barra de Navegación Flotante)

```jsx
export const AppleGlassNavbar = ({
  items,
  activeItem = null,
  onItemClick = () => {}
}) => {
  return (
    <nav className="fixed top-4 left-1/2 z-50 -translate-x-1/2
      flex items-center gap-1 rounded-full
      border border-white/25 bg-white/15 p-1
      shadow-2xl backdrop-blur-2xl
      dark:border-white/10 dark:bg-black/40">
      
      {items.map((item, idx) => (
        <button
          key={idx}
          onClick={() => onItemClick(item.id)}
          className={`
            rounded-full px-4 py-2 text-sm font-medium
            transition-all duration-200
            ${activeItem === item.id
              ? 'bg-white/20 text-white shadow-lg'
              : 'text-white/70 hover:text-white hover:bg-white/10'
            }
          `}>
          {item.label}
        </button>
      ))}
    </nav>
  );
};
```

---

### 10. AppleGlassModal (Modal/Diálogo)

```jsx
import { useState } from 'react';

export const AppleGlassModal = ({
  isOpen,
  title,
  children,
  onClose,
  actions = []
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4
      bg-black/40 backdrop-blur-sm">
      
      <AppleGlassCard className="w-full max-w-md">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">{title}</h2>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white transition-colors">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="mb-6 text-white/80">
          {children}
        </div>

        {/* Actions */}
        {actions.length > 0 && (
          <div className="flex gap-3">
            {actions.map((action, idx) => (
              <AppleGlassButton
                key={idx}
                label={action.label}
                onClick={() => {
                  action.onClick?.();
                  onClose();
                }}
                variant={action.variant || 'default'}
                className="flex-1"
              />
            ))}
          </div>
        )}
      </AppleGlassCard>
    </div>
  );
};
```

---

## Patrones de Composición

### Layout Grid de Cards

```jsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
  <AppleGlassKPI label="Métrica 1" value="1,234" icon="📊" />
  <AppleGlassKPI label="Métrica 2" value="567" icon="💰" />
  <AppleGlassKPI label="Métrica 3" value="89%" icon="📈" />
  <AppleGlassKPI label="Métrica 4" value="45" icon="👥" />
</div>
```

### Dashboard Completo

```jsx
<div className="min-h-screen bg-gradient-to-br 
  from-indigo-500 via-purple-500 to-pink-500 p-8">
  
  <AppleGlassNavbar items={navItems} />
  
  <div className="mt-16 space-y-6">
    {/* KPIs */}
    <div className="grid grid-cols-4 gap-4">
      {/* AppleGlassKPI components */}
    </div>
    
    {/* Charts */}
    <div className="grid grid-cols-2 gap-4">
      {/* AppleGlassChart components */}
    </div>
    
    {/* Table */}
    <AppleGlassTable columns={cols} data={tableData} />
  </div>
</div>
```

---

## Restricciones Críticas ⚠️

### ❌ NO HACER

1. **Bordes opacos planos:** `border-gray-300`, `border-blue-500` ❌
   - Usar siempre canales alfa: `border-white/20`, `border-black/10` ✅

2. **Desenfoque insuficiente:** `backdrop-blur-md` en tablas complejas ❌
   - Mínimo `backdrop-blur-xl` para vidrio obvio ✅

3. **Texto sin contraste:** Colocar texto blanco directo en fondos caóticos ❌
   - Añadir `bg-black/20` detrás del texto si es necesario ✅

4. **Gradientes conflictivos:** Degradados saturados + vidrio = ilegible ❌
   - Mantener contenedor padre con gradientes sutiles ✅

5. **Demasiados estados de hover:** Cada botón con efecto diferente ❌
   - Consistencia: `hover:bg-white/15`, `hover:scale-[1.02]` ✅

### ✅ HACER

- Siempre asumir que existe un `bg-gradient-to-br` en el contenedor padre
- Verificar WCAG AA mínimo antes de implementar
- Usar transiciones suaves: `transition-all duration-200`
- Mantener proporciones de opacidad: 10/20/30 para claridad
- Documentar variantes de color (claro/oscuro)

---

## Checklist de Implementación

Antes de entregar un componente, verificar:

- [ ] ¿El componente tiene al menos 2 capas visuales (fondo + contenido)?
- [ ] ¿El texto tiene contraste mínimo 4.5:1 (WCAG AA)?
- [ ] ¿Se usa `backdrop-blur-xl` o superior?
- [ ] ¿Los bordes usan canales alfa (`/10`, `/20`, `/30`)?
- [ ] ¿Las transiciones son suaves (200ms mínimo)?
- [ ] ¿El componente se ve bien en modo claro Y oscuro?
- [ ] ¿La sombra proyectada está presente (`shadow-xl`)?
- [ ] ¿Se probó en un fondo degradado?

---

## Ejemplos de Uso Avanzado

### Formulario Completo

```jsx
export const AppleGlassForm = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    category: '',
    message: ''
  });

  return (
    <AppleGlassCard className="max-w-md">
      <h2 className="mb-6 text-2xl font-bold text-white">Contacto</h2>

      <div className="space-y-4">
        <AppleGlassInput
          placeholder="Nombre completo"
          value={formData.name}
          onChange={(e) => setFormData({...formData, name: e.target.value})}
        />

        <AppleGlassInput
          type="email"
          placeholder="Email"
          value={formData.email}
          onChange={(e) => setFormData({...formData, email: e.target.value})}
        />

        <AppleGlassSelect
          options={[
            { value: 'general', label: 'Consulta General' },
            { value: 'support', label: 'Soporte Técnico' },
            { value: 'sales', label: 'Ventas' }
          ]}
          value={formData.category}
          onChange={(value) => setFormData({...formData, category: value})}
        />

        <textarea
          className="w-full px-4 py-2.5 rounded-lg border border-white/20 
            bg-white/10 backdrop-blur-md text-white placeholder-white/50
            focus:outline-none focus:border-white/40"
          placeholder="Mensaje"
          rows="4"
          value={formData.message}
          onChange={(e) => setFormData({...formData, message: e.target.value})}
        />

        <AppleGlassButton
          label="Enviar"
          variant="primary"
          onClick={() => console.log(formData)}
          className="w-full"
        />
      </div>
    </AppleGlassCard>
  );
};
```

---

## Configuración Recomendada de Proyecto

### tailwind.config.js
```js
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(0, 0, 0, 0.1)',
      },
    },
  },
  plugins: [],
};
```

### Layout Base
```jsx
<div className="min-h-screen bg-gradient-to-br 
  from-indigo-500 via-purple-500 to-pink-500">
  {/* Todos los componentes Apple Glass aquí */}
</div>
```

---

## Troubleshooting

| Problema | Solución |
|----------|----------|
| Vidrio se ve "plano" | Añade degradado más vivido al padre; aumenta `backdrop-blur` |
| Texto ilegible | Envuelve en `bg-black/20` o reduce saturación del fondo |
| Bordes invisibles | Cambia `border-white/20` a `border-white/30` o `border-white/40` |
| Componente se mezcla con fondo | Aumenta `bg-white/10` a `bg-white/15` o `bg-white/20` |
| Animaciones juletosas | Usa `transition-all duration-300` en lugar de `duration-200` |

---

## Recursos

- **Apple HIG:** https://developer.apple.com/design/human-interface-guidelines/
- **Tailwind CSS:** https://tailwindcss.com/docs
- **React Docs:** https://react.dev
- **Glassmorphism Refs:** https://glassmorphism.com/

---

**Versión:** 1.0
**Última actualización:** 2026
**Mantenedor:** Apple Liquid Glass Expert
