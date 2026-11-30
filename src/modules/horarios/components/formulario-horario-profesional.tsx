"use client";

import { useActionState, useState } from "react";

import { ErrorFormulario, enviarSinReiniciar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import { DIAS, textoTramos, type HorarioSemanal } from "@/lib/horario";
import type { AccionFormulario } from "@/lib/formularios";
import { EditorHorario } from "./editor-horario";

/** Horario del profesional: igual al de la sede, o uno propio con el editor. */
export function FormularioHorarioProfesional({
  profesionalId,
  propio,
  horario,
  horarioSede,
  accion,
  soloLectura,
}: {
  profesionalId: string;
  propio: boolean;
  horario: HorarioSemanal;
  horarioSede: HorarioSemanal;
  accion: AccionFormulario;
  soloLectura: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const [modo, setModo] = useState<"sede" | "propio">(propio ? "propio" : "sede");

  return (
    <form onSubmit={enviarSinReiniciar(enviar)} className="flex flex-col gap-4">
      <input type="hidden" name="profesional_id" value={profesionalId} />
      <fieldset disabled={soloLectura} className="flex flex-col gap-2">
        <legend className="sr-only">Tipo de horario</legend>
        {(
          [
            ["sede", "Igual al horario de la sede"],
            ["propio", "Horario propio"],
          ] as const
        ).map(([valor, texto]) => (
          <label key={valor} className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
            <input
              type="radio"
              name="modo"
              value={valor}
              checked={modo === valor}
              onChange={() => setModo(valor)}
              className="size-5 accent-primary"
            />
            <span>{texto}</span>
          </label>
        ))}
      </fieldset>

      {modo === "propio" ? (
        <EditorHorario inicial={horario} disabled={soloLectura} />
      ) : (
        <ul className="rounded-lg border px-3 py-2 text-sm">
          {DIAS.map(({ dia, nombre }) => (
            <li key={dia} className="flex gap-3 py-1">
              <span className="w-24 flex-none text-muted-foreground">{nombre}</span>
              <span>{textoTramos(horarioSede[dia])}</span>
            </li>
          ))}
        </ul>
      )}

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
