import type { Metadata } from "next";

import { BarraSuperior } from "@/components/barra-superior";
import { exigirSuperAdmin } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Plataforma" };

const ESTADO: Record<string, string> = { activa: "Activa", suspendida: "Suspendida", baja: "De baja" };

export default async function PaginaAdmin() {
  // 404 para cualquiera que no sea super-admin. RLS también lo limita.
  await exigirSuperAdmin();

  const supabase = await crearClienteServidor();
  const { data: empresas, error } = await supabase
    .from("empresas")
    .select("id, nombre, slug, ciudad, estado, tipo_negocio")
    .order("created_at", { ascending: false });

  return (
    <>
      <BarraSuperior titulo="Plataforma" href="/admin" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold">Negocios</h1>
        {error ? (
          <p role="alert" className="mt-6 text-sm text-destructive">
            No se pudieron cargar los negocios.
          </p>
        ) : empresas && empresas.length > 0 ? (
          <ul className="mt-6 divide-y rounded-lg border">
            {empresas.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium">{e.nombre}</p>
                  <p className="text-sm text-muted-foreground">
                    /{e.slug} · {e.ciudad}
                  </p>
                </div>
                <span className={e.estado === "activa" ? "text-sm text-success" : "text-sm text-warning"}>
                  {ESTADO[e.estado]}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-base text-muted-foreground">Aún no hay negocios.</p>
        )}
        <p className="mt-6 text-sm text-muted-foreground">
          Crear y suspender negocios desde aquí llega en la siguiente fase. Por ahora se hace por SQL (ver README).
        </p>
      </main>
    </>
  );
}
