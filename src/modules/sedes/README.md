# Módulo Sede

Datos de la sede del negocio: nombre, dirección, ciudad y celular/WhatsApp. En el MVP cada negocio tiene
**una** sede (la crea el super-admin al dar de alta el negocio). Pantalla: `/panel/<negocio>/sedes`.

## Tablas

| Tabla | Qué guarda | Migración |
|---|---|---|
| `sedes` | `nombre` (único por negocio), `direccion`, `ciudad`, `celular`, `activa` | Fase 0 (`20261129000100_*`) |

## Permisos

- Ver: todos los roles del negocio (`sedes.ver`).
- Editar: dueño y administrador (`sedes.editar`). Crear sedes nuevas: solo dueño (`sedes.crear`, aún sin pantalla).
- Negocio suspendido: solo lectura.

## Reglas

- La dirección se mostrará a los clientes en la página de reservas (Fase 2).
- El celular se guarda solo con números (se quitan espacios, guiones y paréntesis).
- Nombre repetido en el mismo negocio → error `23505`, el aviso sale en el campo nombre.

## Archivos

```
schema.ts                       esquemaSede, CAMPOS_SEDE
actions.ts                      "use server": editarSede (permiso → validar → guardar → listo)
components/formulario-sede.tsx  Formulario
```

Página: `src/app/panel/[empresa]/sedes/page.tsx`. La sede principal se lee con
`obtenerSedePrincipal` (en `equipo/queries.ts`).
