import type { Metadata } from "next";

import { BarraSuperior } from "@/components/barra-superior";
import { exigirSuperAdmin } from "@/lib/auth/sesion";
import { FormularioNegocio } from "@/modules/plataforma/components/formulario-negocio";
import { listarPlanesActivos } from "@/modules/plataforma/queries";

export const metadata: Metadata = { title: "Nuevo negocio" };

export default async function PaginaNuevoNegocio() {
  await exigirSuperAdmin();
  const planes = await listarPlanesActivos();

  return (
    <>
      <BarraSuperior titulo="Plataforma" href="/admin" />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold">Nuevo negocio</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Se crea con su sede principal y le llega un correo al dueño para entrar.
        </p>
        <div className="mt-8">
          <FormularioNegocio planes={planes} />
        </div>
      </main>
    </>
  );
}
