"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { confirmarEnlace } from "../actions";
import type { EstadoConfirmacion } from "../schema";

export function FormularioConfirmacion({ tokenHash, tipo }: { tokenHash: string; tipo: string }) {
  const [estado, accion, enviando] = useActionState<EstadoConfirmacion, FormData>(confirmarEnlace, {});

  return (
    <form action={accion} className="flex flex-col gap-6">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={tipo} />
      {estado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Verificando…" : "Continuar"}
      </Button>
    </form>
  );
}
