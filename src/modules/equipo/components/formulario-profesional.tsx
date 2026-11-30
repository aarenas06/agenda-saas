"use client";

import { useActionState } from "react";

import { Campo } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import type { AccionFormulario } from "@/lib/formularios";
import type { ProfesionalVista } from "../queries";

/** Agregar profesional (sin `profesional`) o editarlo (con `profesional`). */
export function FormularioProfesional({
  accion,
  alTerminar,
  boton,
  profesional,
  disabled,
}: {
  accion: AccionFormulario<"nombre" | "celular">;
  alTerminar: (mensaje?: string) => void;
  boton: string;
  profesional?: ProfesionalVista;
  disabled?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);

  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {profesional ? <input type="hidden" name="id" value={profesional.id} /> : null}
      <Campo
        nombre="nombre"
        etiqueta="Nombre"
        defaultValue={estado.valores?.nombre ?? profesional?.nombre}
        error={estado.campos?.nombre}
        autoComplete="off"
        required
      />
      <Campo
        nombre="celular"
        etiqueta="Celular (opcional)"
        type="tel"
        inputMode="tel"
        defaultValue={estado.valores?.celular ?? profesional?.celular ?? ""}
        error={estado.campos?.celular}
        ayuda="Para escribirle por WhatsApp. No se muestra a los clientes."
      />
      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando || disabled}>
        {enviando ? "Guardando…" : boton}
      </BotonPrincipal>
    </form>
  );
}
