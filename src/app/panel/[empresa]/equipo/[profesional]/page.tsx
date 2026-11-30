import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { anularBloqueo, crearBloqueo, guardarHorarioProfesional } from "@/modules/horarios/actions";
import { HorarioProfesionalVista } from "@/modules/horarios/components/horario-profesional-vista";
import { obtenerHorarioProfesional } from "@/modules/horarios/queries";

export const metadata: Metadata = { title: "Horario" };

/**
 * Controlador de lectura (GET) del horario de un profesional:
 * 1. ¿quién eres y puedes gestionar el equipo?  2. traer horario y bloqueos  3. pintar la vista.
 */
export default async function PaginaHorarioProfesional({
  params,
}: PageProps<"/panel/[empresa]/equipo/[profesional]">) {
  const { empresa: slug, profesional: id } = await params;
  const membresia = await exigirMembresia(slug); // sin acceso a este negocio: 404
  if (!puede(membresia.rol, "profesionales.gestionar")) notFound();
  if (!z.uuid().safeParse(id).success) notFound();

  const datos = await obtenerHorarioProfesional(membresia, id);
  if (!datos) notFound();

  return (
    <div className="max-w-xl p-4 md:p-6">
      <HorarioProfesionalVista
        volverA={`/panel/${slug}/equipo`}
        profesional={datos.profesional}
        propio={datos.propio}
        horario={datos.horario}
        horarioSede={datos.horarioSede}
        bloqueos={datos.bloqueos}
        soloLectura={membresia.empresa.estado !== "activa"}
        acciones={{
          guardarHorario: guardarHorarioProfesional.bind(null, slug),
          crearBloqueo: crearBloqueo.bind(null, slug),
          anularBloqueo: anularBloqueo.bind(null, slug),
        }}
      />
    </div>
  );
}
