# Panel /dev (solo en tu computador)

Página `/dev` para probar la app con cualquier rol sin escribir contraseñas: lista los módulos, su
estado y qué probar a mano, y entra como cada usuario de prueba del `seed.sql`.

## Seguridad

- Solo funciona si `NODE_ENV=development` **y** Supabase apunta a una dirección local (`entorno.ts → esEntornoDev`).
  En staging o producción la página responde 404 y las acciones no hacen nada.
- Usa la contraseña de los usuarios de prueba del seed, que solo existen en la base local.

## Archivos

```
entorno.ts     esEntornoDev (con pruebas en tests/unit/dev-entorno.test.ts)
catalogo.ts    MODULOS (estado, rutas, qué probar) y USUARIOS_DEMO
actions.ts     entrarComo, salirDev
```

Página: `src/app/dev/page.tsx`. Al terminar un módulo, actualiza su entrada en `catalogo.ts`.
