"use client";

import { useState } from "react";

import { formatearCOP } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { ServicioVista } from "../queries";
import { textoDuracion } from "./formulario-servicio";

/** Lista de servicios activos; los desactivados se ven con un botón. */
export function ListaServicios({
  servicios,
  totalProfesionales,
  alElegir,
}: {
  servicios: ServicioVista[];
  totalProfesionales: number;
  alElegir?: (id: string) => void;
}) {
  const [verInactivos, setVerInactivos] = useState(false);
  const activos = servicios.filter((s) => s.activo);
  const inactivos = servicios.filter((s) => !s.activo);

  return (
    <section aria-label="Servicios" className="rounded-lg border">
      {activos.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Aún no hay servicios. Agrega el primero (por ejemplo, Corte).
        </p>
      ) : (
        <ul>
          {activos.map((s) => (
            <FilaServicio key={s.id} servicio={s} totalProfesionales={totalProfesionales} alElegir={alElegir} />
          ))}
        </ul>
      )}

      {inactivos.length > 0 ? (
        <div className="border-t px-4 py-2">
          <button
            type="button"
            onClick={() => setVerInactivos((v) => !v)}
            className="min-h-10 text-sm text-muted-foreground underline underline-offset-3"
          >
            {verInactivos ? "Ocultar desactivados" : `Ver desactivados (${inactivos.length})`}
          </button>
        </div>
      ) : null}
      {verInactivos ? (
        <ul className="border-t">
          {inactivos.map((s) => (
            <FilaServicio key={s.id} servicio={s} totalProfesionales={totalProfesionales} alElegir={alElegir} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** "Todos", "Andrés y Camilo", o "Nadie lo hace aún". Los precios propios van entre paréntesis. */
function quienLoHace(servicio: ServicioVista, totalProfesionales: number) {
  const conPrecio = servicio.profesionales.filter((p) => p.precio != null);
  const extra = conPrecio.map((p) => `${p.nombre} ${formatearCOP(p.precio!)}`).join(", ");
  if (servicio.profesionales.length === 0) return null;
  const nombres =
    servicio.profesionales.length === totalProfesionales
      ? "Todos"
      : servicio.profesionales.map((p) => p.nombre).join(", ");
  return extra ? `${nombres} · ${extra}` : nombres;
}

function FilaServicio({
  servicio: s,
  totalProfesionales,
  alElegir,
}: {
  servicio: ServicioVista;
  totalProfesionales: number;
  alElegir?: (id: string) => void;
}) {
  const quien = quienLoHace(s, totalProfesionales);
  return (
    <li className="border-t first:border-t-0">
      <button
        type="button"
        disabled={!alElegir}
        onClick={() => alElegir?.(s.id)}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left enabled:hover:bg-zinc-50"
      >
        <span className="min-w-0 flex-1">
          <b className={cn("block truncate font-medium", !s.activo && "text-muted-foreground")}>{s.nombre}</b>
          <span className={cn("block truncate text-sm", quien ? "text-muted-foreground" : "text-warning")}>
            {!s.activo ? "Desactivado" : (quien ?? "Nadie lo hace aún: no se podrá agendar")}
          </span>
        </span>
        <span className="flex-none text-right">
          <b className="cifra block font-medium">{formatearCOP(s.precio)}</b>
          <span className="text-sm text-muted-foreground">{textoDuracion(s.duracionMin)}</span>
        </span>
      </button>
    </li>
  );
}
