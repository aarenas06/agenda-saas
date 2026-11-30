# Brief para el prototipo: Agenda SaaS (nombre comercial pendiente)

Este documento explica la idea del producto, cómo está organizado y cómo trabajar con Claude para
diseñar el prototipo. Está pensado para pegarlo completo en una conversación con Claude (claude.ai o
Claude Code) como contexto, y luego pedir pantalla por pantalla.

---

## 1. La idea en una frase

Un sistema en el celular para negocios que trabajan con citas (empieza con una barbería de Neiva):
**agendar, cobrar, controlar inventario y pagarle a cada profesional**, sin cuadernos ni hojas de cálculo.

## 2. Para quién es

| Persona | Qué necesita | Dónde lo usa |
|---|---|---|
| **Dueño** | Ver cómo va el negocio, poner precios, pagarle a su equipo | Celular y computador |
| **Administrador** | Manejar la agenda, la caja y el inventario de su sede | Celular |
| **Cajero** | Cobrar rápido, abrir y cerrar caja, agendar | Celular, con el local lleno |
| **Profesional** (el barbero) | Ver sus citas del día y lo que lleva ganado | Celular, entre cliente y cliente |
| **Cliente final** | Reservar una cita desde un enlace, sin descargar nada | Celular |
| **Super-admin** (Diego) | Crear y suspender negocios en la plataforma | Computador |

Regla de oro: **se usa con una mano, de pie, con el negocio lleno.** Si una tarea toma más de 3 toques,
hay que simplificarla.

## 3. Qué hace (módulos)

El orden sigue el día real del negocio: primero se configura, luego se agenda, luego se cobra y al final
se cuadran inventario y pagos.

| Módulo | Qué hace | Quién lo ve | Fase | Estado |
|---|---|---|---|---|
| Ingreso | Entrar con correo y contraseña, elegir negocio | Todos | 0 | Construido |
| Plataforma | Crear negocios, invitar al dueño por correo, suspender | Super-admin | 1 | Construido |
| Sedes | Direcciones y horarios de cada sede | Dueño, administrador | 1 | Pendiente |
| Equipo | Invitar profesionales, cajeros y administradores | Dueño, administrador | 1 | Pendiente |
| Servicios | Corte, barba, etc., con precio y duración | Dueño, administrador | 1 | Pendiente |
| Esquemas de pago | % por servicio, sueldo fijo o ambos, por profesional | Dueño | 1 | Pendiente |
| Clientes | Datos y autorización de tratamiento de datos (Ley 1581) | Dueño, administrador, cajero | 1 | Pendiente |
| Agenda | Citas del día por profesional, walk-ins, bloqueos | Todos (el profesional solo las suyas) | 2 | Pendiente |
| Reservas por enlace | Página pública para que el cliente reserve | Cliente final | 2 | Pendiente |
| Caja | Abrir/cerrar caja, cobrar servicios y productos, Nequi/Daviplata/efectivo | Dueño, administrador, cajero | 3 | Pendiente |
| Inventario | Productos e insumos, entradas y salidas (kardex) | Dueño, administrador | 4 | Pendiente |
| Pagos a profesionales | Liquidación por semana o quincena | Dueño (el profesional ve "Mis comisiones") | 4 | Pendiente |
| Reportes | Ventas, servicios más vendidos, rendimiento por profesional | Dueño, administrador | 5 | Pendiente |

## 4. Estructura de la app (mapa de pantallas)

```
/ingresar                       Entrar
/panel                          Elegir negocio (si tienes varios)
/panel/<negocio>                Inicio del negocio
   ├─ agenda                    Agenda del día
   ├─ caja                      Cobrar / abrir / cerrar caja
   ├─ clientes                  Lista y ficha de cliente
   ├─ servicios                 Servicios y precios
   ├─ equipo                    Profesionales y usuarios
   ├─ sedes                     Sedes
   ├─ inventario                Productos e insumos
   ├─ pagos                     Esquemas y liquidaciones (dueño)
   ├─ comisiones                Mis comisiones (profesional)
   └─ reportes                  Reportes
/reservar/<negocio>             Página pública de reservas (cliente final)
/admin                          Plataforma (super-admin)
```

### Navegación

- **Celular:** barra inferior con máximo 3 opciones: **Inicio · Agenda · Menú**. "Menú" abre la lista
  completa de módulos que le tocan a ese rol. El cajero ve **Cobrar** en lugar de Agenda.
- **Computador:** menú lateral a la izquierda con todos los módulos del rol.
- **Arriba:** nombre del negocio (y de la sede si hay varias) y "Salir".
- Cada rol ve solo sus módulos. Ejemplo: el profesional ve Inicio, Agenda y Mis comisiones.

## 5. Las tres pantallas más importantes

Si el prototipo solo tuviera tres pantallas, serían estas. Diseñarlas primero.

1. **Agenda del día (profesional y cajero).** Columnas o lista por profesional, la hora actual marcada,
   citas como bloques con nombre del cliente y servicio. Botón principal: **Nueva cita**. Un toque en una
   cita: ver, marcar "llegó", cobrar.
2. **Cobrar (cajero).** Elegir cliente (o "Cliente general"), agregar servicios/productos con un toque,
   total grande, elegir método de pago (Efectivo, Nequi, Daviplata, Otro), botón **Cobrar $ 25.000**.
   Meta: cobrar en 3 toques o menos.
3. **Inicio del dueño.** Lo de hoy en 4 cifras: ventas, citas, caja abierta/cerrada, profesional con más
   servicios. Debajo, accesos a los módulos.

## 6. Guía de diseño minimalista

Cada pantalla tiene **una tarea principal**. Casi todo es blanco y gris; el color se usa solo para la
acción principal y para estados.

### Colores

| Uso | Color |
|---|---|
| Fondo | `#ffffff` |
| Texto principal | `#111111` |
| Texto secundario | `#6b6b70` |
| Bordes | `#e6e6e8` |
| Fondo suave (hover, chips) | `#f4f4f5` |
| **Acento: solo el botón principal** | `#1d3557` (azul oscuro) |
| Éxito (pagado, activa) | `#15803d` |
| Advertencia (suspendida, pendiente) | `#b45309` |
| Error / anular | `#b91c1c` |

### Tipografía

- Fuente **Geist** (o Inter si no está disponible).
- Solo tres tamaños: **14 px** (secundario), **16 px** (normal), **24 px** (títulos).
- El dinero con números tabulares para que las cifras queden alineadas: `$ 25.000` (sin decimales,
  punto de miles, pesos colombianos).

### Espacios y formas

- Espacios en múltiplos de 8 px. Mucho aire, pocos bordes.
- Esquinas redondeadas de 8 px. Sin sombras fuertes ni degradados.
- Botones y elementos tocables de **mínimo 44 px de alto**.
- Iconos de línea (Lucide), solo cuando ayudan a entender.

### Textos

- Español de Colombia, cortos y con verbos directos: "Cobrar", "Nueva cita", "Cerrar caja", "Guardar".
  Nunca "Enviar" ni "Submit".
- Estado vacío: una frase y un botón. Ej. "Aún no hay citas hoy." + **Agendar**.
- Errores junto al campo, diciendo qué pasó y qué hacer. Ej. "Escribe solo números, de 7 a 15 dígitos".

### Estados que toda pantalla debe mostrar

Cargando · vacío · con datos · error · negocio suspendido (solo lectura, con aviso arriba).

## 7. Cómo trabajar el prototipo con Claude

### Paso a paso

1. **Abre una conversación nueva** y pega este documento completo.
2. **Pide una pantalla a la vez**, empezando por las tres del punto 5. Ejemplo de mensaje:

   > Con el brief de arriba, diseña la pantalla **Agenda del día** para el rol **cajero**, en celular
   > (360 × 640). Hazla como prototipo HTML interactivo con datos de ejemplo de una barbería de Neiva:
   > 3 profesionales, 8 citas, una de ellas walk-in. Respeta la guía de diseño minimalista.

3. **Revisa en tu celular** (o con el navegador en tamaño celular) y responde con cambios concretos:
   "el botón Nueva cita queda muy abajo", "quita la columna de teléfono", "muéstrame cómo se ve vacía".
4. Cuando una pantalla te guste, pide la siguiente **"con el mismo estilo de la anterior"**.
5. Al final pide **"une todas las pantallas en un solo prototipo navegable con el menú del punto 4"**.
6. Lleva el prototipo a la barbería piloto y anota qué entienden y qué no. Esas notas son la entrada
   para construir cada módulo de verdad.

### Del prototipo al producto

El prototipo es para **decidir cómo se ve y cómo se usa**. El producto real se construye en el
repositorio con Claude Code, módulo por módulo, siguiendo `CLAUDE.md`:

- Cada módulo es un PR pequeño: base de datos con seguridad por negocio (RLS), validación en el
  servidor, pantallas y pruebas.
- Las pantallas del prototipo aprobadas se usan como referencia visual de ese PR.
- En tu computador, `http://localhost:3000/dev` muestra todos los módulos, su estado y botones para
  entrar como cada rol de prueba.

### Datos de ejemplo para usar en el prototipo

- Negocio: **Barbería Demo**, Neiva, sede Principal (Calle 10 # 5-20).
- Profesionales: Andrés, Camilo, Johan.
- Servicios: Corte $ 25.000 (30 min) · Barba $ 15.000 (20 min) · Corte + barba $ 35.000 (45 min) ·
  Cejas $ 8.000 (10 min).
- Productos: Cera para cabello $ 28.000 · Shampoo $ 22.000.
- Pagos: Efectivo, Nequi, Daviplata.

## 8. Lo que NO entra en el prototipo (por ahora)

- Recordatorios por WhatsApp (después del piloto).
- Cobro integrado con Nequi/Daviplata: solo se registra el método de pago.
- Facturación electrónica DIAN.
- Modo oscuro.

## 9. Preguntas abiertas para validar con la barbería piloto

- ¿Cómo combinan sueldo fijo y porcentaje hoy?
- ¿Los recordatorios por WhatsApp son indispensables para empezar?
- ¿La caja se maneja desde un celular o desde una tablet fija en el mostrador?
- ¿Cuántos clientes llegan sin cita (walk-in) en un día normal?
