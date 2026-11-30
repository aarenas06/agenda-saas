"use client";

import { useActionState } from "react";

import { Campo, Selector } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { AccionFormulario } from "@/lib/formularios";
import type { RolMiembro } from "@/lib/supabase/database.types";
import type { MiembroVista } from "../queries";
import { ROLES_INVITABLES, puedeAsignarRol } from "../schema";

/** Cambiar el rol de una persona del equipo. */
export function FormularioRol({
  accion,
  miembro,
  miRol,
  alTerminar,
  disabled,
}: {
  accion: AccionFormulario;
  miembro: MiembroVista;
  miRol: RolMiembro;
  alTerminar: (mensaje?: string) => void;
  disabled?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const roles = ROLES_INVITABLES.filter((rol) => puedeAsignarRol(miRol, rol));

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="miembro_id" value={miembro.id} />
      <Campo nombre="rol" etiqueta="Rol">
        {(control) => (
          <Selector {...control} defaultValue={miembro.rol} disabled={disabled}>
            {roles.map((rol) => (
              <option key={rol} value={rol}>
                {NOMBRE_ROL[rol]}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
      {miembro.rol === "profesional" && miembro.profesionalId ? (
        <p className="text-sm text-muted-foreground">
          Si deja de ser profesional, su columna en la agenda queda sin cuenta.
        </p>
      ) : null}
      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando || disabled}>
        {enviando ? "Guardando…" : "Guardar rol"}
      </BotonPrincipal>
    </form>
  );
}
