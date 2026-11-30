import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AvisoVistaPrevia } from "@/components/aviso-vista-previa";
import { exigirMembresia } from "@/lib/auth/sesion";
import { moduloPara } from "@/lib/navegacion";
import { CajaCobro } from "@/modules/caja/components/caja-cobro";

export const metadata: Metadata = { title: "Caja" };

export default async function PaginaCaja({ params }: PageProps<"/panel/[empresa]/caja">) {
  const { empresa: slug } = await params;
  const { rol, empresa } = await exigirMembresia(slug);
  const modulo = moduloPara(rol, "caja");
  // El profesional no ve la caja.
  if (!modulo) notFound();

  return (
    <div className="max-w-[1240px] p-4 md:p-6">
      <AvisoVistaPrevia fase={modulo.fase} />
      <CajaCobro soloLectura={empresa.estado === "suspendida"} />
    </div>
  );
}
