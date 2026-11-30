"use client";

import { useActionState } from "react";

import { ErrorFormulario, enviarSinReiniciar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import type { HorarioSemanal } from "@/lib/horario";
import type { AccionFormulario } from "@/lib/formularios";
import { EditorHorario } from "./editor-horario";

/** Horario de atención de la sede (en la pantalla Sede). */
export function FormularioHorarioSede({
  sedeId,
  horario,
  accion,
  soloLectura,
}: {
  sedeId: string;
  horario: HorarioSemanal;
  accion: AccionFormulario;
  soloLectura: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});

  return (
    <form onSubmit={enviarSinReiniciar(enviar)} className="flex flex-col gap-4">
      <input type="hidden" name="sede_id" value={sedeId} />
      <EditorHorario inicial={horario} disabled={soloLectura} />
      <ErrorFormulario texto={estado.error} />
      {estado.ok ? (
        <p role="status" className="text-sm text-success">
          {estado.mensaje}
        </p>
      ) : null}
      <BotonPrincipal type="submit" disabled={enviando || soloLectura}>
        {enviando ? "Guardando…" : "Guardar horario"}
      </BotonPrincipal>
    </form>
  );
}
