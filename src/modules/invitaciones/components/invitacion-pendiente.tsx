"use client";

import { useActionState } from "react";

import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { RolMiembro } from "@/lib/supabase/database.types";
import { responderInvitacion } from "../actions";

export function InvitacionPendiente({
  miembroId,
  empresa,
  rol,
}: {
  miembroId: string;
  empresa: string;
  rol: RolMiembro;
}) {
  const [estado, enviar, enviando] = useActionState(responderInvitacion, {});
  return (
    <li className="rounded-lg border border-warning/40 px-4 py-3">
      <p className="text-base">
        <b className="font-medium">{empresa}</b> te invitó como {NOMBRE_ROL[rol].toLowerCase()}.
      </p>
      <form action={enviar} className="mt-3 flex gap-2">
        <input type="hidden" name="miembro_id" value={miembroId} />
        <button
          type="submit"
          name="aceptar"
          value="si"
          disabled={enviando}
          className="h-11 flex-1 rounded-lg bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          Aceptar
        </button>
        <button
          type="submit"
          name="aceptar"
          value="no"
          disabled={enviando}
          className="h-11 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200"
        >
          Rechazar
        </button>
      </form>
      {estado.error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
    </li>
  );
}
