import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AvisoVistaPrevia } from "@/components/aviso-vista-previa";
import { exigirMembresia } from "@/lib/auth/sesion";
import { moduloPara } from "@/lib/navegacion";
import { AgendaDia } from "@/modules/agenda/components/agenda-dia";

export const metadata: Metadata = { title: "Agenda" };

export default async function PaginaAgenda({ params }: PageProps<"/panel/[empresa]/agenda">) {
  const { empresa: slug } = await params;
  const { rol, empresa } = await exigirMembresia(slug);
  const modulo = moduloPara(rol, "agenda");
  if (!modulo) notFound();

  return (
    <div className="max-w-[1240px] p-4 md:p-6">
      <AvisoVistaPrevia fase={modulo.fase} />
      <AgendaDia
        slug={slug}
        soloLectura={empresa.estado === "suspendida"}
        puedeCobrar={Boolean(moduloPara(rol, "caja"))}
      />
    </div>
  );
}
