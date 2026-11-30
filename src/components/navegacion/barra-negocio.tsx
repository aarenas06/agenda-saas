import { CircleAlert, LogOut } from "lucide-react";
import Link from "next/link";

import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { RolMiembro } from "@/lib/supabase/database.types";
import { salir } from "@/modules/auth/actions";
import { esEntornoDev } from "@/modules/dev/entorno";

type Props = { negocio: string; sede: string | null; rol: RolMiembro; suspendido: boolean };

/** Barra superior dentro de un negocio: nombre, sede, rol y salir. Con aviso si el negocio está suspendido. */
export function BarraNegocio({ negocio, sede, rol, suspendido }: Props) {
  return (
    <>
      <header className="flex h-15 flex-none items-center gap-3 border-b px-4 md:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
          <b className="truncate text-base font-medium text-foreground">{negocio}</b>
          {sede ? (
            <span className="hidden truncate sm:inline">
              <span aria-hidden="true">· </span>
              {sede}
            </span>
          ) : null}
        </div>
        <span className="hidden text-sm text-muted-foreground sm:inline">{NOMBRE_ROL[rol]}</span>
        {esEntornoDev() ? (
          <Link
            href="/dev"
            className="inline-flex h-10 items-center rounded-lg px-2.5 text-sm text-warning hover:bg-secondary"
          >
            Dev
          </Link>
        ) : null}
        <form action={salir}>
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogOut className="size-[18px]" aria-hidden="true" />
            Salir
          </button>
        </form>
      </header>
      {suspendido ? (
        <div
          role="status"
          className="flex flex-none items-center gap-2 bg-warning/10 px-4 py-2.5 text-sm text-warning md:px-6"
        >
          <CircleAlert className="size-[18px] flex-none" aria-hidden="true" />
          <span>
            Negocio suspendido: puedes consultar todo, pero no agendar, cobrar ni cambiar datos. Escribe a soporte para
            reactivarlo.
          </span>
        </div>
      ) : null}
    </>
  );
}
