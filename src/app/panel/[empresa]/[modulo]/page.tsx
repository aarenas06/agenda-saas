import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconoModulo } from "@/components/navegacion/icono-modulo";
import { exigirMembresia } from "@/lib/auth/sesion";
import { MENU, moduloPara } from "@/lib/navegacion";

export async function generateMetadata({ params }: PageProps<"/panel/[empresa]/[modulo]">): Promise<Metadata> {
  const { modulo } = await params;
  return { title: MENU.find((m) => m.ruta === modulo)?.texto ?? "Módulo" };
}

/** Módulos del menú que aún no se diseñan ni se construyen. Si el rol no lo ve, 404. */
export default async function PaginaModuloPendiente({ params }: PageProps<"/panel/[empresa]/[modulo]">) {
  const { empresa: slug, modulo: ruta } = await params;
  const { rol } = await exigirMembresia(slug);
  const modulo = moduloPara(rol, ruta);
  if (!modulo || modulo.estado !== "pronto") notFound();

  return (
    <div className="max-w-[1240px] p-4 md:p-6">
      <h1 className="text-2xl leading-tight font-semibold">{modulo.texto}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{modulo.descripcion}</p>
      <div className="mt-6 flex flex-col items-center gap-3 rounded-lg border px-6 py-18 text-center">
        <IconoModulo icono={modulo.icono} className="size-8" />
        <p>Este módulo se construye en la {modulo.fase}.</p>
        <p className="max-w-md text-sm text-muted-foreground">Por ahora puedes probar Inicio, Agenda y Caja.</p>
      </div>
    </div>
  );
}
