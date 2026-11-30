import type { RolMiembro } from "@/lib/supabase/database.types";

/**
 * Matriz única de permisos por rol dentro de una empresa.
 *
 * La app la usa para mostrar u ocultar acciones. La seguridad real está en las
 * políticas RLS (supabase/migrations) y sus pruebas (supabase/tests/database).
 * Si cambias algo aquí, cambia la política y la prueba pgTAP en el mismo PR.
 */
export const ROLES = ["dueno", "administrador", "cajero", "profesional"] as const satisfies readonly RolMiembro[];

export const NOMBRE_ROL: Record<RolMiembro, string> = {
  dueno: "Dueño",
  administrador: "Administrador",
  cajero: "Cajero",
  profesional: "Profesional",
};

export const PERMISOS = {
  "empresa.editar": ["dueno"],
  "sedes.ver": ["dueno", "administrador", "cajero", "profesional"],
  "sedes.crear": ["dueno"],
  "sedes.editar": ["dueno", "administrador"],
  "equipo.ver": ["dueno", "administrador"],
  "equipo.gestionar_operativos": ["dueno", "administrador"], // cajeros y profesionales
  "equipo.gestionar_directivos": ["dueno"], // dueños y administradores
  "auditoria.ver": ["dueno", "administrador"],
  // Profesionales (tabla profesionales): el profesional solo se ve a sí mismo por RLS.
  "profesionales.ver": ["dueno", "administrador", "cajero"],
  "profesionales.gestionar": ["dueno", "administrador"],
  // Servicios: todos los ven (el cajero cobra, el profesional agenda); dueño y administrador los cambian.
  "servicios.ver": ["dueno", "administrador", "cajero", "profesional"],
  "servicios.gestionar": ["dueno", "administrador"],
  // Clientes (datos personales, Ley 1581): el profesional no los ve. Anonimizar es solo del dueño.
  "clientes.ver": ["dueno", "administrador", "cajero"],
  "clientes.gestionar": ["dueno", "administrador", "cajero"],
  "clientes.anonimizar": ["dueno"],
  // Agenda: todos la ven (el profesional, solo la suya, por RLS); agendan dueño, administrador y cajero.
  "agenda.ver": ["dueno", "administrador", "cajero", "profesional"],
  "agenda.gestionar": ["dueno", "administrador", "cajero"],
} as const satisfies Record<string, readonly RolMiembro[]>;

export type Permiso = keyof typeof PERMISOS;

export function puede(rol: RolMiembro, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly RolMiembro[]).includes(rol);
}
