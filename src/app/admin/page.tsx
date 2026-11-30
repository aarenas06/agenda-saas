import type { Metadata } from "next";
import Link from "next/link";

import { BarraSuperior } from "@/components/barra-superior";
import { Button } from "@/components/ui/button";
import { exigirSuperAdmin } from "@/lib/auth/sesion";
import { BotonEstado } from "@/modules/plataforma/components/boton-estado";
import { listarNegocios } from "@/modules/plataforma/queries";

export const metadata: Metadata = { title: "Plataforma" };

const ESTADO: Record<string, string> = { activa: "Activa", suspendida: "Suspendida", baja: "De baja" };

export default async function PaginaAdmin({ searchParams }: PageProps<"/admin">) {
  // 404 para cualquiera que no sea super-admin. RLS también lo limita.
  await exigirSuperAdmin();
  const { creado, invitado } = await searchParams;
  const negocios = await listarNegocios();

  return (
    <>
      <BarraSuperior titulo="Plataforma" href="/admin" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Negocios</h1>
          <Button asChild>
            <Link href="/admin/negocios/nuevo">Nuevo negocio</Link>
          </Button>
        </div>

        {typeof creado === "string" ? (
          <p role="status" className="mt-6 rounded-lg border border-success/40 px-4 py-3 text-sm text-success">
            Negocio creado.{" "}
            {invitado === "1"
              ? "Le enviamos al dueño un correo para crear su contraseña."
              : "El dueño ya tenía cuenta: lo verá al entrar."}
          </p>
        ) : null}

        {negocios === null ? (
          <p role="alert" className="mt-6 text-sm text-destructive">
            No se pudieron cargar los negocios. Recarga la página.
          </p>
        ) : negocios.length > 0 ? (
          <ul className="mt-6 divide-y rounded-lg border">
            {negocios.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium">{e.nombre}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    /{e.slug} · {e.ciudad} ·{" "}
                    <span className={e.estado === "activa" ? "text-success" : "text-warning"}>{ESTADO[e.estado]}</span>
                  </p>
                </div>
                <BotonEstado empresaId={e.id} estado={e.estado} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-base text-muted-foreground">Aún no hay negocios.</p>
        )}
      </main>
    </>
  );
}
