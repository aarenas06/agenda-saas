"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import type { EstadoEmpresa } from "@/lib/supabase/database.types";
import { cambiarEstadoNegocio } from "../actions";

/** Suspender (solo lectura) o reactivar un negocio. */
export function BotonEstado({ empresaId, estado }: { empresaId: string; estado: EstadoEmpresa }) {
  const [resultado, accion, enviando] = useActionState(cambiarEstadoNegocio, {});
  if (estado === "baja") return null;
  const siguiente = estado === "activa" ? "suspendida" : "activa";

  return (
    <form action={accion} className="flex flex-col items-end gap-1">
      <input type="hidden" name="empresa_id" value={empresaId} />
      <input type="hidden" name="estado" value={siguiente} />
      <Button type="submit" variant="outline" size="sm" disabled={enviando}>
        {siguiente === "suspendida" ? "Suspender" : "Reactivar"}
      </Button>
      {resultado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {resultado.error}
        </p>
      ) : null}
    </form>
  );
}
