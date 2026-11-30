"use client";

import { useActionState } from "react";

import { Campo, Selector } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { AccionFormulario } from "@/lib/formularios";
import type { RolMiembro } from "@/lib/supabase/database.types";
import type { ProfesionalVista } from "../queries";
import { ROLES_INVITABLES, puedeAsignarRol } from "../schema";

/**
 * Invitar a alguien con un rol. Con `profesional`, es "Darle acceso a la app"
 * a un profesional que ya existe: el nombre y el rol ya vienen dados.
 */
export function FormularioInvitacion({
  accion,
  alTerminar,
  miRol,
  profesional,
}: {
  accion: AccionFormulario<"nombre" | "correo" | "rol">;
  alTerminar: (mensaje?: string) => void;
  miRol: RolMiembro;
  profesional?: ProfesionalVista;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const roles = ROLES_INVITABLES.filter((rol) => puedeAsignarRol(miRol, rol));

  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {profesional ? (
        <>
          <input type="hidden" name="profesional_id" value={profesional.id} />
          <input type="hidden" name="rol" value="profesional" />
          <input type="hidden" name="nombre" value={profesional.nombre} />
          <p className="text-base text-muted-foreground">
            {profesional.nombre} podrá ver su agenda y lo que lleva ganado. No verá la caja ni a los demás
            profesionales.
          </p>
        </>
      ) : (
        <>
          <Campo
            nombre="nombre"
            etiqueta="Nombre completo"
            autoComplete="off"
            defaultValue={estado.valores?.nombre}
            error={estado.campos?.nombre}
            required
          />
          <Campo nombre="rol" etiqueta="Rol" error={estado.campos?.rol}>
            {(control) => (
              <Selector {...control} defaultValue={estado.valores?.rol ?? "cajero"}>
                {roles.map((rol) => (
                  <option key={rol} value={rol}>
                    {NOMBRE_ROL[rol]}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        </>
      )}
      <Campo
        nombre="correo"
        etiqueta="Correo"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        defaultValue={estado.valores?.correo}
        error={estado.campos?.correo}
        ayuda="Le llega un enlace para crear su contraseña."
        required
      />
      {/* Al dar acceso el campo rol está oculto: su error se muestra aquí. */}
      {profesional ? <ErrorFormulario texto={estado.campos?.rol} /> : null}
      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar invitación"}
      </BotonPrincipal>
    </form>
  );
}
