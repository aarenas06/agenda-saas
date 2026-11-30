"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import type { ProfesionalVista } from "../queries";
import { Inicial } from "./piezas";

/** Lista de profesionales activos; los desactivados se ven con un botón. */
export function ListaProfesionales({
  profesionales,
  alElegir,
}: {
  profesionales: ProfesionalVista[];
  alElegir: (id: string) => void;
}) {
  const [verInactivos, setVerInactivos] = useState(false);
  const activos = profesionales.filter((p) => p.activo);
  const inactivos = profesionales.filter((p) => !p.activo);

  return (
    <section aria-labelledby="titulo-profesionales" className="rounded-lg border">
      <h2 id="titulo-profesionales" className="border-b px-4 py-3 text-base font-medium">
        Profesionales
        <span className="ml-2 text-sm font-normal text-muted-foreground">Aparecen como columnas en la agenda</span>
      </h2>

      {activos.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Aún no hay profesionales. Agrega al primero para empezar a agendar.
        </p>
      ) : (
        <ul>
          {activos.map((p) => (
            <FilaProfesional key={p.id} profesional={p} onClick={() => alElegir(p.id)} />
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
          {inactivos.map((p) => (
            <FilaProfesional key={p.id} profesional={p} onClick={() => alElegir(p.id)} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function FilaProfesional({ profesional: p, onClick }: { profesional: ProfesionalVista; onClick: () => void }) {
  const etiqueta = !p.activo ? "Desactivado" : p.miembroId ? "Con acceso" : "Sin acceso";
  return (
    <li className="border-t first:border-t-0">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full items-center gap-3 px-4 text-left hover:bg-zinc-50"
      >
        <Inicial nombre={p.nombre} apagado={!p.activo} />
        <span className="min-w-0 flex-1">
          <b className={cn("block truncate font-medium", !p.activo && "text-muted-foreground")}>{p.nombre}</b>
          <span className="cifra text-sm text-muted-foreground">
            {p.celular ? p.celular.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3") : "Sin celular"}
          </span>
        </span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs whitespace-nowrap",
            p.activo && p.miembroId ? "bg-success/10 text-success" : "bg-secondary text-muted-foreground",
          )}
        >
          {etiqueta}
        </span>
      </button>
    </li>
  );
}
