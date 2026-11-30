"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { definirContrasena } from "../actions";
import type { EstadoContrasena } from "../schema";

export function FormularioContrasena() {
  const [estado, accion, enviando] = useActionState<EstadoContrasena, FormData>(definirContrasena, {});

  return (
    <form action={accion} className="flex flex-col gap-6" noValidate>
      <Campo
        nombre="password"
        etiqueta="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        ayuda="Mínimo 10 caracteres, con letras y números."
        error={estado.campos?.password}
        required
      />
      <Campo
        nombre="confirmacion"
        etiqueta="Repite la contraseña"
        type="password"
        autoComplete="new-password"
        error={estado.campos?.confirmacion}
        required
      />
      {estado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
