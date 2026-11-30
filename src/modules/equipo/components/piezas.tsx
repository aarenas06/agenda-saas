"use client";

import { useActionState } from "react";

import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import type { AccionFormulario } from "@/lib/formularios";
import { cn } from "@/lib/utils";

/** Círculo con la inicial del nombre. */
export function Inicial({ nombre, apagado }: { nombre: string; apagado?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 flex-none place-items-center rounded-full bg-secondary text-sm font-semibold",
        apagado && "text-muted-foreground",
      )}
    >
      {nombre.charAt(0).toUpperCase()}
    </span>
  );
}

/** Botón "Desactivar / Reactivar" (o "Quitar / Devolver acceso"). No borra: cambia `activo`. */
export function BotonEstado({
  accion,
  id,
  activo,
  alTerminar,
  disabled,
  textos,
}: {
  accion: AccionFormulario;
  id: string;
  activo: boolean;
  alTerminar: (mensaje?: string) => void;
  disabled?: boolean;
  textos: [desactivar: string, activar: string];
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);

  return (
    <form action={enviar} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="activo" value={activo ? "false" : "true"} />
      <ErrorFormulario texto={estado.error} />
      <button
        type="submit"
        disabled={enviando || disabled}
        className={cn(
          "h-11 rounded-lg px-4 font-medium disabled:opacity-50",
          activo ? "text-destructive hover:bg-destructive/5" : "bg-secondary hover:bg-zinc-200",
        )}
      >
        {activo ? textos[0] : textos[1]}
      </button>
    </form>
  );
}
