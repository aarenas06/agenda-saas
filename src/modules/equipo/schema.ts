import { z } from "zod";

import type { RolMiembro } from "@/lib/supabase/database.types";

const nombre = z
  .string({ error: "Escribe el nombre" })
  .trim()
  .min(2, { error: "Escribe el nombre" })
  .max(80, { error: "Máximo 80 caracteres" });

const celular = z
  .string()
  .optional()
  .transform((v) => (v ?? "").replace(/[\s()-]/g, ""))
  .pipe(
    z
      .string()
      .regex(/^(\+?[0-9]{7,15})?$/, { error: "Escribe solo números, de 7 a 15 dígitos" })
      .transform((v) => (v ? v : null)),
  );

const correo = z
  .string({ error: "Escribe el correo" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Escribe un correo válido" }))
  .pipe(z.string().max(254, { error: "Correo demasiado largo" }));

export const esquemaProfesional = z.object({ nombre, celular });
export const CAMPOS_PROFESIONAL = ["nombre", "celular"] as const;

export const esquemaEditarProfesional = esquemaProfesional.extend({ id: z.uuid() });

/** Roles que se pueden invitar desde Equipo (dueños solo los crea el super-admin). */
export const ROLES_INVITABLES = ["administrador", "cajero", "profesional"] as const satisfies readonly RolMiembro[];

export const esquemaInvitacion = z.object({
  nombre,
  correo,
  rol: z.enum(ROLES_INVITABLES, { error: "Elige un rol" }),
  // Al dar acceso a un profesional que ya existe, su fila se enlaza con la cuenta.
  profesional_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
});

export const CAMPOS_INVITACION = ["nombre", "correo", "rol"] as const;

export const esquemaCambioRol = z.object({ miembro_id: z.uuid(), rol: z.enum(ROLES_INVITABLES) });
export const esquemaActivo = z.object({
  id: z.uuid(),
  activo: z.enum(["true", "false"]).transform((v) => v === "true"),
});

/** ¿Este rol puede invitar o cambiar a alguien con `objetivo`? Igual a la política RLS de miembros. */
export function puedeAsignarRol(rol: RolMiembro, objetivo: RolMiembro): boolean {
  if (rol === "dueno") return objetivo !== "dueno";
  if (rol === "administrador") return objetivo === "cajero" || objetivo === "profesional";
  return false;
}
