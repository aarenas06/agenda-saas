"use client";

import { useEffect, useRef } from "react";

import { aMinutos, deMinutos, horaLegible } from "@/lib/horario";
import { cn } from "@/lib/utils";
import type { CitaVista, ProfesionalDia } from "../queries";
import { TEXTO_ESTADO } from "../schema";

const PX = 1.6; // píxeles por minuto

/** Color de cada cita según su estado (los del prototipo). */
export const FONDO_ESTADO = {
  reservada: "bg-secondary",
  confirmada: "bg-secondary",
  en_curso: "bg-warning/10",
  atendida: "bg-success/10",
  cancelada: "bg-zinc-50 text-muted-foreground line-through",
  no_llego: "bg-zinc-50 text-muted-foreground",
} as const;

const MOTIVO = { dia_libre: "Día libre", vacaciones: "Vacaciones", diligencia: "Diligencia", otro: "Bloqueado" } as const;

/**
 * Grilla del día: una columna por profesional, filas de 30 minutos.
 * Gris rayado = no trabaja o está bloqueado. Tocar un espacio libre abre "Nueva cita" en esa hora.
 */
export function GrillaDia({
  profesionales,
  citas,
  rango: [apertura, cierre],
  ahora,
  abierta,
  alElegirCita,
  alElegirHueco,
}: {
  profesionales: ProfesionalDia[];
  citas: CitaVista[];
  rango: [number, number];
  /** Minuto actual si el día es hoy; null para otros días. */
  ahora: number | null;
  abierta: string | null;
  alElegirCita: (id: string) => void;
  alElegirHueco?: (profesionalId: string, minuto: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, ((ahora ?? apertura) - apertura) * PX - 120);
  }, [ahora, apertura]);

  const alto = (cierre - apertura) * PX + 12;
  const marcas: number[] = [];
  for (let m = apertura; m <= cierre; m += 30) marcas.push(m);
  const columnas = `64px repeat(${Math.max(profesionales.length, 1)}, minmax(140px, 1fr))`;

  if (!profesionales.length) {
    return (
      <p className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
        No hay profesionales activos. Agrégalos en Equipo.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <div ref={scroller} className="relative max-h-[calc(100dvh-250px)] min-h-80 overflow-auto">
        <div style={{ minWidth: 64 + profesionales.length * 140 }}>
          {/* Encabezado: un profesional por columna */}
          <div className="sticky top-0 z-[4] grid border-b bg-background" style={{ gridTemplateColumns: columnas }}>
            <div />
            {profesionales.map((p) => (
              <div key={p.id} className="flex h-12 items-center gap-2 border-l px-3 font-medium">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-secondary text-xs font-semibold">
                  {p.nombre.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{p.nombre}</span>
                <small className="text-sm font-normal whitespace-nowrap text-muted-foreground">
                  {citas.filter((c) => c.profesionalId === p.id && c.estado !== "cancelada").length}
                </small>
              </div>
            ))}
          </div>

          <div className="relative grid" style={{ gridTemplateColumns: columnas, height: alto }}>
            {/* Horas */}
            <div className="relative">
              {marcas
                .filter((m) => m % 60 === 0)
                .map((m) => (
                  <span
                    key={m}
                    className="absolute right-2.5 -translate-y-1/2 text-xs text-muted-foreground"
                    style={{ top: (m - apertura) * PX }}
                  >
                    {horaLegible(deMinutos(m)).replace(":00", "")}
                  </span>
                ))}
            </div>
            {marcas.map((m) => (
              <div
                key={m}
                className={cn("absolute right-0 left-16 border-t", m % 60 ? "border-dashed border-zinc-100" : "border-border")}
                style={{ top: (m - apertura) * PX }}
              />
            ))}

            {profesionales.map((p) => (
              <ColumnaProfesional
                key={p.id}
                profesional={p}
                citas={citas.filter((c) => c.profesionalId === p.id)}
                apertura={apertura}
                cierre={cierre}
                abierta={abierta}
                alElegirCita={alElegirCita}
                alElegirHueco={alElegirHueco}
              />
            ))}

            {ahora != null && ahora >= apertura && ahora <= cierre ? (
              <div
                className="pointer-events-none absolute right-0 left-[58px] z-[3] border-t-2 border-foreground"
                style={{ top: (ahora - apertura) * PX }}
              >
                <span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-foreground" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const RAYADO = "bg-[repeating-linear-gradient(135deg,#f4f4f5_0_6px,#fafafa_6px_12px)]";

function ColumnaProfesional({
  profesional: p,
  citas,
  apertura,
  cierre,
  abierta,
  alElegirCita,
  alElegirHueco,
}: {
  profesional: ProfesionalDia;
  citas: CitaVista[];
  apertura: number;
  cierre: number;
  abierta: string | null;
  alElegirCita: (id: string) => void;
  alElegirHueco?: (profesionalId: string, minuto: number) => void;
}) {
  // Ratos en que no trabaja: antes, entre y después de sus tramos.
  const fuera: [number, number][] = [];
  let cursor = apertura;
  for (const [a, b] of p.tramos) {
    if (aMinutos(a) > cursor) fuera.push([cursor, aMinutos(a)]);
    cursor = Math.max(cursor, aMinutos(b));
  }
  if (cursor < cierre) fuera.push([cursor, cierre]);

  return (
    <div
      className="relative border-l"
      onClick={(e) => {
        if (!alElegirHueco || e.target !== e.currentTarget) return;
        const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
        alElegirHueco(p.id, apertura + Math.floor(y / PX / 15) * 15);
      }}
    >
      {fuera.map(([a, b]) => (
        <div
          key={`f${a}`}
          className={cn("pointer-events-none absolute inset-x-0", RAYADO)}
          style={{ top: (a - apertura) * PX, height: (b - a) * PX }}
        />
      ))}
      {p.bloqueos.map((b) => (
        <div
          key={`b${b.inicio}`}
          className={cn(
            "pointer-events-none absolute right-1 left-1 z-[1] flex items-start rounded-lg px-2.5 py-1 text-sm text-muted-foreground",
            RAYADO,
          )}
          style={{ top: (Math.max(b.inicio, apertura) - apertura) * PX, height: (Math.min(b.fin, cierre) - Math.max(b.inicio, apertura)) * PX - 2 }}
        >
          {MOTIVO[b.motivo as keyof typeof MOTIVO] ?? "Bloqueado"}
        </div>
      ))}
      {citas.map((c) => {
        const h = Math.max((c.fin - c.inicio) * PX - 2, 22);
        const chico = h < 44;
        const nombre = c.cliente?.nombre ?? "Cliente general";
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => alElegirCita(c.id)}
            title={`${nombre} · ${c.servicio} · ${horaLegible(deMinutos(c.inicio))}`}
            className={cn(
              "absolute right-1 left-1 z-[2] flex overflow-hidden rounded-lg text-left text-sm leading-tight hover:brightness-[.97]",
              chico ? "flex-row items-center gap-1.5 px-2.5" : "flex-col px-2.5 py-1.5",
              FONDO_ESTADO[c.estado],
              c.estado === "cancelada" && "opacity-60",
              abierta === c.id && "shadow-[inset_0_0_0_2px_var(--foreground)]",
            )}
            style={{ top: (c.inicio - apertura) * PX, height: h }}
          >
            <b className="truncate font-medium">{nombre}</b>
            <span className="truncate text-muted-foreground">
              {!chico && c.sinCita ? "Sin cita · " : ""}
              {c.servicio}
            </span>
            {h > 60 ? <span className="text-xs text-muted-foreground">{TEXTO_ESTADO[c.estado]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
