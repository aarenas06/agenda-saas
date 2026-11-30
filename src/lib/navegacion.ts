import type { RolMiembro } from "@/lib/supabase/database.types";

/**
 * Menú de módulos del negocio (según el prototipo de Inicio, Agenda y Caja).
 * Muestra u oculta opciones según el rol, pero NO es la seguridad: cada página
 * revisa permisos en el servidor y la base los vuelve a revisar con RLS.
 *
 * estado:
 *   "vista_previa"  pantalla del prototipo con datos de ejemplo (no guarda nada)
 *   "pronto"        el módulo aún no se diseña ni se construye
 *   "listo"         módulo real con datos de la base
 * Cuando un módulo se construye: pasa a "listo" y usa sus permisos de src/lib/auth/permisos.ts en `roles`.
 */

export type IconoModulo =
  "inicio" | "agenda" | "caja" | "clientes" | "servicios" | "equipo" | "sedes" | "inventario" | "pagos" | "reportes";

export type EstadoItem = "listo" | "vista_previa" | "pronto";

export type ItemMenu = {
  clave: string;
  texto: string;
  descripcion: string;
  /** "" es el inicio; "agenda" es /panel/<slug>/agenda. */
  ruta: string;
  icono: IconoModulo;
  /** "operacion" va arriba; "gestion" va después del separador. */
  grupo: "operacion" | "gestion";
  roles: readonly RolMiembro[];
  estado: EstadoItem;
  fase: string;
};

const DIRECTIVOS = ["dueno", "administrador"] as const;

export const MENU: readonly ItemMenu[] = [
  {
    clave: "inicio",
    texto: "Inicio",
    descripcion: "Las cifras de hoy.",
    ruta: "",
    icono: "inicio",
    grupo: "operacion",
    roles: DIRECTIVOS,
    estado: "vista_previa",
    fase: "Fase 5",
  },
  {
    clave: "agenda",
    texto: "Agenda",
    descripcion: "Citas del día por profesional.",
    ruta: "agenda",
    icono: "agenda",
    grupo: "operacion",
    roles: ["dueno", "administrador", "cajero", "profesional"],
    estado: "vista_previa",
    fase: "Fase 2",
  },
  {
    clave: "caja",
    texto: "Caja",
    descripcion: "Cobrar, abrir y cerrar caja.",
    ruta: "caja",
    icono: "caja",
    grupo: "operacion",
    roles: ["dueno", "administrador", "cajero"],
    estado: "vista_previa",
    fase: "Fase 3",
  },
  {
    clave: "clientes",
    texto: "Clientes",
    descripcion: "Lista y ficha de cada cliente, con su autorización de datos.",
    ruta: "clientes",
    icono: "clientes",
    grupo: "operacion",
    roles: ["dueno", "administrador", "cajero"],
    estado: "pronto",
    fase: "Fase 1",
  },
  {
    clave: "comisiones",
    texto: "Mis comisiones",
    descripcion: "Lo que llevas ganado en el periodo.",
    ruta: "comisiones",
    icono: "pagos",
    grupo: "operacion",
    roles: ["profesional"],
    estado: "pronto",
    fase: "Fase 4",
  },
  {
    clave: "servicios",
    texto: "Servicios",
    descripcion: "Corte, barba y demás, con precio y duración.",
    ruta: "servicios",
    icono: "servicios",
    grupo: "gestion",
    roles: DIRECTIVOS,
    estado: "pronto",
    fase: "Fase 1",
  },
  {
    clave: "equipo",
    texto: "Equipo",
    descripcion: "Profesionales, cajeros y administradores.",
    ruta: "equipo",
    icono: "equipo",
    grupo: "gestion",
    roles: DIRECTIVOS,
    estado: "listo",
    fase: "Fase 1",
  },
  {
    clave: "sedes",
    texto: "Sede",
    descripcion: "Dirección y datos de contacto de la sede.",
    ruta: "sedes",
    icono: "sedes",
    grupo: "gestion",
    roles: DIRECTIVOS,
    estado: "listo",
    fase: "Fase 1",
  },
  {
    clave: "inventario",
    texto: "Inventario",
    descripcion: "Productos e insumos, entradas y salidas.",
    ruta: "inventario",
    icono: "inventario",
    grupo: "gestion",
    roles: DIRECTIVOS,
    estado: "pronto",
    fase: "Fase 4",
  },
  {
    clave: "pagos",
    texto: "Pagos",
    descripcion: "Esquemas de pago y liquidaciones del equipo.",
    ruta: "pagos",
    icono: "pagos",
    grupo: "gestion",
    roles: ["dueno"],
    estado: "pronto",
    fase: "Fase 4",
  },
  {
    clave: "reportes",
    texto: "Reportes",
    descripcion: "Ventas, servicios más vendidos y rendimiento.",
    ruta: "reportes",
    icono: "reportes",
    grupo: "gestion",
    roles: DIRECTIVOS,
    estado: "pronto",
    fase: "Fase 5",
  },
];

export function menuPara(rol: RolMiembro): ItemMenu[] {
  return MENU.filter((i) => i.roles.includes(rol));
}

/** Módulo por su ruta, solo si el rol lo puede ver. */
export function moduloPara(rol: RolMiembro, ruta: string): ItemMenu | undefined {
  return menuPara(rol).find((i) => i.ruta === ruta);
}

export function rutaItem(slug: string, item: Pick<ItemMenu, "ruta">): string {
  return item.ruta ? `/panel/${slug}/${item.ruta}` : `/panel/${slug}`;
}
