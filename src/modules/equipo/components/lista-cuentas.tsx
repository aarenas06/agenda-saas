"use client";

import { UserPlus } from "lucide-react";

import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { RolMiembro } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { MiembroVista } from "../queries";
import { puedeAsignarRol } from "../schema";
import { Inicial } from "./piezas";

/** Personas con acceso a la app. Solo se pueden abrir las que tu rol puede cambiar (y nunca a ti mismo). */
export function ListaCuentas({
  miembros,
  miRol,
  miMiembroId,
  soloLectura,
  alInvitar,
  alElegir,
}: {
  miembros: MiembroVista[];
  miRol: RolMiembro;
  miMiembroId: string;
  soloLectura: boolean;
  alInvitar: () => void;
  alElegir: (id: string) => void;
}) {
  return (
    <section aria-labelledby="titulo-cuentas" className="mt-6 rounded-lg border">
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <h2 id="titulo-cuentas" className="flex-1 py-1 text-base font-medium">
          Personas con acceso
        </h2>
        <button
          type="button"
          disabled={soloLectura}
          onClick={alInvitar}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          Invitar
        </button>
      </div>

      <ul>
        {miembros.map((m) => {
          const soyYo = m.id === miMiembroId;
          const editable = !soyYo && puedeAsignarRol(miRol, m.rol);
          const estado = !m.activo ? " · sin acceso" : m.pendiente ? " · invitación pendiente" : "";
          return (
            <li key={m.id} className="border-t first:border-t-0">
              <button
                type="button"
                disabled={!editable}
                onClick={() => alElegir(m.id)}
                className="flex min-h-14 w-full items-center gap-3 px-4 text-left enabled:hover:bg-zinc-50"
              >
                <Inicial nombre={m.nombre} apagado={!m.activo} />
                <span className="min-w-0 flex-1">
                  <b className={cn("block truncate font-medium", !m.activo && "text-muted-foreground")}>
                    {m.nombre}
                    {soyYo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                  </b>
                  <span className="text-sm text-muted-foreground">
                    {NOMBRE_ROL[m.rol]}
                    {estado}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
