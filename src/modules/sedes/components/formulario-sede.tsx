"use client";

import { useActionState } from "react";

import { Campo } from "@/components/ui/campo";
import { BotonPrincipal } from "@/components/ui/opciones";
import type { EstadoFormulario } from "@/modules/equipo/schema";
import type { CampoSede } from "../schema";

type Sede = { id: string; nombre: string; direccion: string | null; ciudad: string | null; celular: string | null };

export function FormularioSede({
  sede,
  accion,
  soloLectura,
}: {
  sede: Sede;
  accion: (p: EstadoFormulario<CampoSede>, f: FormData) => Promise<EstadoFormulario<CampoSede>>;
  soloLectura: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const e = estado.campos ?? {};
  const v = { ...sede, ...estado.valores };

  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="id" value={sede.id} />
      <Campo
        nombre="nombre"
        etiqueta="Nombre de la sede"
        defaultValue={v.nombre}
        error={e.nombre}
        disabled={soloLectura}
        required
      />
      <Campo
        nombre="direccion"
        etiqueta="Dirección"
        autoComplete="street-address"
        defaultValue={v.direccion ?? ""}
        error={e.direccion}
        ayuda="La verán tus clientes en la página de reservas."
        disabled={soloLectura}
      />
      <Campo nombre="ciudad" etiqueta="Ciudad" defaultValue={v.ciudad ?? ""} error={e.ciudad} disabled={soloLectura} />
      <Campo
        nombre="celular"
        etiqueta="Celular o WhatsApp de la sede"
        type="tel"
        inputMode="tel"
        defaultValue={v.celular ?? ""}
        error={e.celular}
        disabled={soloLectura}
      />
      {estado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
      {estado.ok ? (
        <p role="status" className="text-sm text-success">
          {estado.mensaje}
        </p>
      ) : null}
      <BotonPrincipal type="submit" disabled={enviando || soloLectura}>
        {enviando ? "Guardando…" : "Guardar"}
      </BotonPrincipal>
    </form>
  );
}
