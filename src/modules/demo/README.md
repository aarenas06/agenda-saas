# Vista previa: demo, agenda y caja

Inicio, Agenda y Caja se ven en el panel con el diseño del prototipo, pero con **datos de ejemplo**:
nada se guarda. Sirven para validar el diseño con la barbería piloto antes de construir cada módulo.

| Carpeta | Qué tiene |
|---|---|
| `demo/datos.ts` | Datos de ejemplo y cálculos puros (totales, ventas por método, ranking). Con pruebas en `tests/unit/demo.test.ts` |
| `agenda/components/agenda-dia.tsx` | Agenda del día por profesional (vista previa) |
| `caja/components/caja-cobro.tsx` | Cobro y resumen de caja (vista previa) |

Páginas: `src/app/panel/[empresa]/page.tsx` (Inicio), `agenda/page.tsx`, `caja/page.tsx`. Todas muestran
el aviso "Vista previa" (`src/components/aviso-vista-previa.tsx`).

## Qué pasa en cada fase

- **Fase 2 (Agenda)**: `agenda-dia.tsx` se conecta a tablas reales y se parte en piezas
  (columna, cita, panel de cita) con su `actions.ts` y `queries.ts`. Los profesionales salen de Equipo.
- **Fase 3 (Caja)**: lo mismo con `caja-cobro.tsx`.
- Cuando ambos estén reales, `demo/` se borra.

No se parten ahora porque se reescriben al conectarlos a la base.
