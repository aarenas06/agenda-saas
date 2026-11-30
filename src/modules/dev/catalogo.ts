/**
 * Catálogo de módulos para el panel /dev. Actualízalo en cada PR que agregue
 * o termine un módulo (paso del skill nuevo-modulo).
 */

export type EstadoModulo = "listo" | "en_pr" | "pendiente";

export type Modulo = {
  nombre: string;
  fase: string;
  estado: EstadoModulo;
  descripcion: string;
  /** Pantallas para probar. `{empresa}` se reemplaza por el slug de Barbería Demo. */
  rutas: { ruta: string; texto: string; quien: string }[];
  /** Qué revisar a mano además de las pruebas automáticas. */
  probar?: string[];
};

export const MODULOS: Modulo[] = [
  {
    nombre: "Ingreso y sesión",
    fase: "Fase 0",
    estado: "listo",
    descripcion: "Entrar con correo y contraseña, elegir negocio, salir.",
    rutas: [
      { ruta: "/ingresar", texto: "Entrar", quien: "Sin sesión" },
      { ruta: "/panel", texto: "Mis negocios", quien: "Cualquiera con sesión" },
    ],
    probar: ["Contraseña mala: mensaje genérico, sin decir si el correo existe."],
  },
  {
    nombre: "Empresas, sedes y roles",
    fase: "Fase 0",
    estado: "listo",
    descripcion: "Aislamiento entre negocios con RLS y auditoría de cambios.",
    rutas: [{ ruta: "/panel/{empresa}", texto: "Inicio del negocio", quien: "Miembros de Barbería Demo" }],
    probar: [
      "Entra como otra@demo.local y abre /panel/barberia-demo: debe dar 404.",
      "Cada rol ve un texto distinto en el inicio.",
    ],
  },
  {
    nombre: "Panel de plataforma",
    fase: "Fase 1 · PR 1",
    estado: "en_pr",
    descripcion: "Crear negocios con su sede y dueño, invitar por correo, suspender y reactivar.",
    rutas: [
      { ruta: "/admin", texto: "Negocios", quien: "Super-admin" },
      { ruta: "/admin/negocios/nuevo", texto: "Nuevo negocio", quien: "Super-admin" },
      { ruta: "/cuenta/contrasena", texto: "Crear contraseña", quien: "Recién invitado" },
    ],
    probar: [
      "Crea un negocio con un correo nuevo (ej. prueba1@prueba.local) y abre el correo en Mailpit.",
      "Con la sesión de super-admin abierta, el enlace debe pedirte salir primero.",
      "Sal, abre el enlace, crea la contraseña y verifica que entras como dueño del negocio nuevo.",
      "Suspende Barbería Demo y entra como dueno@demo.local: aviso de solo lectura.",
      "Crea otro negocio con dueno@demo.local: debe pedirte confirmar el vínculo.",
    ],
  },
  {
    nombre: "Menú, Inicio, Agenda y Caja (prototipo)",
    fase: "Prototipo",
    estado: "en_pr",
    descripcion:
      "Menú lateral real por rol. Inicio, Agenda y Caja son vista previa con datos de ejemplo (no guardan nada).",
    rutas: [
      { ruta: "/panel/{empresa}", texto: "Inicio", quien: "Dueño, administrador" },
      { ruta: "/panel/{empresa}/agenda", texto: "Agenda", quien: "Todos" },
      { ruta: "/panel/{empresa}/caja", texto: "Caja", quien: "Dueño, administrador, cajero" },
    ],
    probar: [
      "Entra como dueño: el menú muestra todos los módulos; como cajero: solo Agenda, Caja y Clientes.",
      "Oculta el menú con el botón de abajo y recarga: debe recordar que estaba oculto.",
      "Agenda: toca una cita, márcala como llegó y cóbrala. Crea una cita nueva sin elegir hora: pide la hora.",
      "Caja: agrega un corte sin elegir quién atendió y cobra: debe pedirlo. Paga con $ 50.000: muestra el cambio.",
      "Cierra la caja sin escribir el efectivo contado: debe pedirlo.",
      "Suspende Barbería Demo desde /admin: los botones de agendar y cobrar quedan desactivados.",
      "Entra como profesional y abre /panel/barberia-demo/caja: debe dar 404.",
    ],
  },
  {
    nombre: "Equipo y sede",
    fase: "Fase 1 · PR 2",
    estado: "en_pr",
    descripcion:
      "Profesionales con cuenta opcional (columnas de la agenda), invitar cajeros y administradores, datos de la sede.",
    rutas: [
      { ruta: "/panel/{empresa}/equipo", texto: "Equipo", quien: "Dueño, administrador" },
      { ruta: "/panel/{empresa}/sedes", texto: "Sede", quien: "Dueño, administrador" },
    ],
    probar: [
      "Como dueño agrega un profesional sin celular: aparece en la lista como 'Sin acceso'.",
      "Agrega dos con el mismo nombre: debe avisar que ya existe.",
      "El plan Piloto permite 6 profesionales activos: al llegar al tope, el botón se desactiva.",
      "Abre a Camilo y toca 'Darle acceso' con un correo nuevo: el correo llega a Mailpit.",
      "Invita a un cajero; luego quítale el acceso y devuélveselo.",
      "Invita como cajero a otra@demo.local (ya tiene cuenta): la lista muestra el nombre que escribiste y 'invitación pendiente'. Entra como otra@demo.local, ve a Tus negocios y acepta.",
      "Como administrador, abre a la dueña: no se puede editar. El administrador no ve la opción de invitar administradores.",
      "Como profesional (Andrés), abre /panel/barberia-demo/equipo: debe dar 404.",
      "Edita la dirección de la sede y revisa que la barra de arriba muestre el nombre nuevo.",
    ],
  },
  {
    nombre: "Servicios",
    fase: "Fase 1 · PR 3",
    estado: "listo",
    descripcion: "Catálogo con precio y duración, quién hace cada servicio y precio propio por profesional.",
    rutas: [{ ruta: "/panel/{empresa}/servicios", texto: "Servicios", quien: "Dueño, administrador" }],
    probar: [
      "Como dueño abre Servicios: Corte sale con 'Todos · Andrés $ 30.000' (Andrés cobra más).",
      "Crea 'Corte + cejas' con precio 32.000 y 40 min: por defecto lo hacen todos.",
      "Crea otro llamado 'corte' (en minúscula): debe avisar que ya existe.",
      "Escribe el precio con coma (25,5): debe pedir pesos sin centavos y no borrar lo escrito.",
      "Abre Barba, desmarca a Johan y ponle a Camilo precio propio 18.000: la lista lo muestra.",
      "Desmarca a todos en un servicio: sale en ámbar 'Nadie lo hace aún'.",
      "Desactiva Cejas y reactívalo desde 'Ver desactivados'.",
      "Como cajero o profesional abre /panel/barberia-demo/servicios: debe dar 404 (los ven en Caja y Agenda).",
    ],
  },
  {
    nombre: "Esquemas de pago",
    fase: "Fase 1 · PR 4",
    estado: "pendiente",
    descripcion: "Porcentaje, sueldo fijo o ambos por profesional, con vigencia.",
    rutas: [],
  },
  {
    nombre: "Horarios",
    fase: "Fase 2 · PR 1",
    estado: "listo",
    descripcion: "Horario de atención de la sede, horario de cada profesional y días libres o bloqueos.",
    rutas: [
      { ruta: "/panel/{empresa}/sedes", texto: "Horario de la sede", quien: "Dueño, administrador" },
      { ruta: "/panel/{empresa}/equipo", texto: "Equipo → Horario y días libres", quien: "Dueño, administrador" },
    ],
    probar: [
      "En Sede, abajo, cambia el horario del sábado y guarda.",
      "En Equipo abre a Johan → Horario y días libres: tiene almuerzo de 12 a 2 y no trabaja el sábado.",
      "Pon la tarde del lunes empezando a las 11:00: avisa que los tramos se cruzan y no borra lo elegido.",
      "Pon a Camilo 'Igual al horario de la sede' y guarda.",
      "Bloquea a Andrés unas vacaciones de 3 días; luego quítalas.",
      "Como profesional abre /panel/barberia-demo/equipo/<id>: debe dar 404.",
    ],
  },
  {
    nombre: "Horarios",
    fase: "Fase 2 · PR 1",
    estado: "listo",
    descripcion: "Horario de atención de la sede, horario de cada profesional y días libres o bloqueos.",
    rutas: [
      { ruta: "/panel/{empresa}/sedes", texto: "Horario de la sede", quien: "Dueño, administrador" },
      { ruta: "/panel/{empresa}/equipo", texto: "Equipo → Horario y días libres", quien: "Dueño, administrador" },
    ],
    probar: [
      "En Sede, abajo, cambia el horario del sábado y guarda.",
      "En Equipo abre a Johan → Horario y días libres: tiene almuerzo de 12 a 2 y no trabaja el sábado.",
      "Pon la tarde del lunes empezando a las 11:00: avisa que los tramos se cruzan y no borra lo elegido.",
      "Pon a Camilo 'Igual al horario de la sede' y guarda.",
      "Bloquea a Andrés unas vacaciones de 3 días; luego quítalas.",
      "Como profesional abre /panel/barberia-demo/equipo/<id>: debe dar 404.",
    ],
  },
  {
    nombre: "Agenda (citas)",
    fase: "Fase 2 · PR 2",
    estado: "listo",
    descripcion: "Agenda del día real: citas sin cruces, horas libres, llegó sin cita y estados.",
    rutas: [{ ruta: "/panel/{empresa}/agenda", texto: "Agenda", quien: "Todos (el profesional ve solo la suya)" }],
    probar: [
      "Abre la Agenda: salen las citas de ejemplo de hoy; Johan en gris antes de las 9 y en su almuerzo.",
      "Nueva cita → Corte → Andrés: dice $ 30.000 (su precio propio) y ofrece solo horas libres.",
      "Toca un espacio libre de la grilla: abre la cita con ese profesional y esa hora.",
      "Abre una cita → Llegó → Atendida. Otra → Cancelar cita (pide motivo).",
      "Nueva cita → Llegó sin cita: queda en curso a la hora actual.",
      "Mañana: Camilo tiene día libre (columna rayada).",
      "Como profesional (Andrés): ve solo su columna, sin nombres de clientes ni botones.",
    ],
  },
  {
    nombre: "Clientes",
    fase: "Fase 1 · PR 4",
    estado: "listo",
    descripcion: "Clientes con autorización de datos obligatoria (Ley 1581), buscador y borrado a pedido.",
    rutas: [{ ruta: "/panel/{empresa}/clientes", texto: "Clientes", quien: "Dueño, administrador, cajero" }],
    probar: [
      "Busca 'juan' y luego '300123': encuentra a Juan Pérez por nombre y por celular (la URL no cambia).",
      "Crea un cliente sin marcar 'El cliente aceptó': no se guarda y no borra lo escrito.",
      "Créalo con la autorización: al abrirlo dice 'Autorizó el <fecha> · En persona'.",
      "Crea otro con el celular 3001234567: avisa que ya existe.",
      "Como cajero edita la nota de un cliente. El cajero no ve 'Borrar datos del cliente'.",
      "Como dueño, en Carlos Gómez marca 'El cliente pidió borrar sus datos' y confirma: desaparece de la lista.",
      "Como profesional (Andrés) abre /panel/barberia-demo/clientes: debe dar 404.",
    ],
  },
];

/** Usuarios de supabase/seed.sql. Solo existen en la base local. */
export const USUARIOS_DEMO = [
  { correo: "super@demo.local", rol: "Super-admin", destino: "/admin" },
  { correo: "dueno@demo.local", rol: "Dueño · Barbería Demo", destino: "/panel/barberia-demo" },
  { correo: "admin@demo.local", rol: "Administrador · Barbería Demo", destino: "/panel/barberia-demo" },
  { correo: "cajero@demo.local", rol: "Cajero · Barbería Demo", destino: "/panel/barberia-demo" },
  { correo: "profesional@demo.local", rol: "Profesional · Barbería Demo", destino: "/panel/barberia-demo" },
  { correo: "otra@demo.local", rol: "Dueña · Salón Otra Empresa", destino: "/panel/salon-otra-empresa" },
] as const;

export const SLUG_DEMO = "barberia-demo";
