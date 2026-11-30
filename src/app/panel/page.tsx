import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BarraSuperior } from "@/components/barra-superior";
import { NOMBRE_ROL } from "@/lib/auth/permisos";
import { esSuperAdmin, exigirUsuario, obtenerMembresias } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { InvitacionPendiente } from "@/modules/invitaciones/components/invitacion-pendiente";

export const metadata: Metadata = { title: "Tus negocios" };

export default async function PaginaPanel() {
  await exigirUsuario();
  const supabase = await crearClienteServidor();
  const [membresias, superAdmin, { data: invitaciones }] = await Promise.all([
    obtenerMembresias(),
    esSuperAdmin(),
    supabase.rpc("mis_invitaciones"),
  ]);
  const pendientes = invitaciones ?? [];

  // Con un solo negocio y nada que responder, no hay nada que elegir.
  if (membresias.length === 1 && !superAdmin && pendientes.length === 0) {
    redirect(`/panel/${membresias[0].empresa.slug}`);
  }

  return (
    <>
      <BarraSuperior />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold">Tus negocios</h1>

        {pendientes.length > 0 ? (
          <ul className="mt-6 flex flex-col gap-3" aria-label="Invitaciones pendientes">
            {pendientes.map((i) => (
              <InvitacionPendiente key={i.miembro_id} miembroId={i.miembro_id} empresa={i.empresa} rol={i.rol} />
            ))}
          </ul>
        ) : null}

        {membresias.length === 0 ? (
          pendientes.length === 0 ? (
            <p className="mt-6 text-base text-muted-foreground">
              Aún no perteneces a ningún negocio. Pide al dueño que te invite.
            </p>
          ) : null
        ) : (
          <ul className="mt-6 divide-y rounded-lg border">
            {membresias.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/panel/${m.empresa.slug}`}
                  className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                >
                  <span className="text-base font-medium">{m.empresa.nombre}</span>
                  <span className="text-sm text-muted-foreground">{NOMBRE_ROL[m.rol]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {superAdmin ? (
          <p className="mt-8 text-sm">
            <Link href="/admin" className="underline underline-offset-4">
              Administrar la plataforma
            </Link>
          </p>
        ) : null}
      </main>
    </>
  );
}
