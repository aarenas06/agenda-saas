"use client";

import { useEffect } from "react";

import type { EstadoFormulario } from "@/lib/formularios";

/** Llama `alTerminar` cuando la acción guardó bien (para cerrar el panel y mostrar el aviso). */
export function useAlTerminar(estado: EstadoFormulario, alTerminar: (mensaje?: string) => void) {
  useEffect(() => {
    if (estado.ok) alTerminar(estado.mensaje);
    // Solo cuando cambia el resultado de la acción.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
}

/** Error general del formulario (el que no pertenece a un campo). */
export function ErrorFormulario({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  );
}
