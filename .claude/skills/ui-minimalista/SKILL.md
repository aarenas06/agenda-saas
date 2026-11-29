---
name: ui-minimalista
description: Diseñar o revisar pantallas con la guía de estilo minimalista del proyecto, pensadas para usar con una mano en el celular. Úsalo en todo PR con pantallas.
---

# UI minimalista

Cada pantalla tiene **una tarea principal**, casi todo es blanco y gris, y el color se usa solo para
la acción principal o para estados. Debe poder usarse con una mano, con el negocio lleno.

Para decisiones de identidad visual nuevas (pantallas de referencia, página pública de reservas),
lee también el skill `frontend-design`, pero esta guía manda donde haya conflicto.

## Tokens (src/app/globals.css)

| Elemento | Regla |
|---|---|
| Color | Fondo blanco, texto `--foreground`, grises `--muted-foreground` para lo secundario. Acento único `--primary` solo para el botón principal. `success`/`warning`/`destructive` solo para estados. Nunca colores sueltos en hex en componentes. |
| Tipografía | Geist. Solo tres tamaños: `text-sm` (14), `text-base` (16), `text-2xl` (24). Dinero con clase `cifra` (números tabulares). |
| Espaciado | Múltiplos de 8 px (`gap-2`, `p-4`, `mt-6`, `mt-8`). Mucho aire, pocos bordes, sin sombras fuertes ni degradados. |
| Esquinas | `rounded-lg` (8 px). |
| Iconos | Lucide, de línea, solo cuando ayudan a entender. |

## Reglas de pantalla

- Una acción principal por pantalla, visible sin desplazarse en un celular de 360 × 640.
- Botones de al menos 44 px de alto (`Button` ya lo cumple). Cobrar una venta en 3 toques o menos.
- Máximo 3 opciones en la barra inferior del celular.
- Dinero: `formatearCOP(25000)` → `$ 25.000`. Sin decimales.
- Textos en español de Colombia, verbos directos: "Cobrar", "Nueva cita", "Cerrar caja". Sin
  mayúsculas sostenidas en etiquetas, sin "Enviar"/"Submit".
- Estado vacío: una frase y un botón ("Aún no hay citas hoy." + "Agendar").
- Errores: qué pasó y qué hacer, junto al campo (`aria-invalid` + `aria-describedby`).
- Accesibilidad: contraste WCAG AA, foco visible, todo usable con teclado en computador, `lang="es-CO"`.

## Revisión antes del PR

1. Corre `npm run dev` y abre la pantalla con el navegador en tamaño celular (360 px de ancho).
   Si tienes Playwright, toma captura con `devices['Pixel 7']` y revísala.
2. Revisa: ¿una sola acción principal? ¿se entiende en 3 segundos? ¿algo sobra? Quita un elemento.
3. Revisa estados: cargando, vacío, error, empresa suspendida (solo lectura).
