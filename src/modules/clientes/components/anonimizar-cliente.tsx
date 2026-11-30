"use client";

import { useActionState } from "react";

import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import type { AccionFormulario } from "@/lib/formularios";

/**
 * "El cliente pidió borrar sus datos" (Ley 1581). Solo lo ve el dueño.
 * No se puede deshacer, por eso pide marcar una casilla antes.
 */
export function AnonimizarCliente({
  accion,
  clienteId,
  alTerminar,
}: {
  accion: AccionFormulario<"confirmo">;
  clienteId: string;
  alTerminar: (mensaje?: string) => void;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);

  return (
    <form action={enviar} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={clienteId} />
      <h3 className="text-base font-medium">Borrar sus datos</h3>
      <p className="text-sm text-muted-foreground">
        Si el cliente lo pide, se borran su nombre, celular, correo, cumpleaños y nota. Sus ventas pasadas quedan como
        «Cliente anonimizado». No se puede deshacer.
      </p>
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="confirmo" value="si" className="mt-0.5 size-5 flex-none accent-destructive" />
        <span className="text-sm">El cliente pidió borrar sus datos</span>
      </label>
      {estado.campos?.confirmo ? <p className="text-sm text-destructive">{estado.campos.confirmo}</p> : null}
      <ErrorFormulario texto={estado.error} />
      <button
        type="submit"
        disabled={enviando}
        className="h-11 rounded-lg px-4 font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
      >
        {enviando ? "Borrando…" : "Borrar datos del cliente"}
      </button>
    </form>
  );
}
