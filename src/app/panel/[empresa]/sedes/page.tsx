import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { obtenerSedePrincipal } from "@/modules/equipo/queries";
import { guardarHorarioSede } from "@/modules/horarios/actions";
import { FormularioHorarioSede } from "@/modules/horarios/components/formulario-horario-sede";
import { obtenerHorarioSede } from "@/modules/horarios/queries";
import { editarSede } from "@/modules/sedes/actions";
import { FormularioSede } from "@/modules/sedes/components/formulario-sede";

export const metadata: Metadata = { title: "Sede" };

export default async function PaginaSedes({ params }: PageProps<"/panel/[empresa]/sedes">) {
  const { empresa: slug } = await params;
  const membresia = await exigirMembresia(slug);
  if (!puede(membresia.rol, "sedes.editar")) notFound();
  const [sede, horario] = await Promise.all([
    obtenerSedePrincipal(membresia.empresa.id),
    obtenerHorarioSede(membresia.empresa.id),
  ]);

  return (
    <div className="max-w-md p-4 md:p-6">
      <h1 className="text-2xl leading-tight font-semibold">Sede</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Por ahora cada negocio tiene una sede.
      </p>
      <div className="mt-8">
        {sede ? (
          <FormularioSede
            sede={sede}
            accion={editarSede.bind(null, slug)}
            soloLectura={membresia.empresa.estado !== "activa"}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Este negocio no tiene una sede activa. Escribe a soporte.</p>
        )}
      </div>
      {horario ? (
        <section aria-labelledby="titulo-horario-sede" className="mt-10">
          <h2 id="titulo-horario-sede" className="text-base font-medium">
            Horario de atención
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Los profesionales trabajan este horario, salvo que tengan uno propio (en Equipo).
          </p>
          <FormularioHorarioSede
            sedeId={horario.sedeId}
            horario={horario.horario}
            accion={guardarHorarioSede.bind(null, slug)}
            soloLectura={membresia.empresa.estado !== "activa"}
          />
        </section>
      ) : null}
    </div>
  );
}
