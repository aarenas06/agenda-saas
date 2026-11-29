"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ingresar } from "../actions";
import type { EstadoIngreso } from "../schema";

export function FormularioIngreso({ siguiente }: { siguiente?: string }) {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(ingresar, {});

  return (
    <form action={accion} className="flex flex-col gap-6" noValidate>
      {siguiente ? <input type="hidden" name="siguiente" value={siguiente} /> : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Correo</Label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          defaultValue={estado.email}
          aria-invalid={Boolean(estado.campos?.email)}
          aria-describedby={estado.campos?.email ? "email-error" : undefined}
          required
        />
        {estado.campos?.email ? (
          <p id="email-error" className="text-sm text-destructive">
            {estado.campos.email}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(estado.campos?.password)}
          aria-describedby={estado.campos?.password ? "password-error" : undefined}
          required
        />
        {estado.campos?.password ? (
          <p id="password-error" className="text-sm text-destructive">
            {estado.campos.password}
          </p>
        ) : null}
      </div>

      {estado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}

      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
