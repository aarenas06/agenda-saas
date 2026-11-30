import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import {
  cambiarEstadoMiembro,
  cambiarEstadoProfesional,
  cambiarRolMiembro,
  crearProfesional,
  editarProfesional,
  invitarMiembro,
} from "@/modules/equipo/actions";
import { EquipoVista } from "@/modules/equipo/components/equipo-vista";
import { obtenerEquipo } from "@/modules/equipo/queries";

export const metadata: Metadata = { title: "Equipo" };

/**
 * Controlador de lectura (GET) de Equipo:
 * 1. ¿quién eres y puedes entrar?  2. traer los datos  3. pintar la vista con las acciones.
 * `.bind(null, slug)` deja cada acción lista con el negocio ya puesto.
 */
export default async function PaginaEquipo({ params }: PageProps<"/panel/[empresa]/equipo">) {
  const { empresa: slug } = await params;
  const membresia = await exigirMembresia(slug); // sin acceso a este negocio: 404
  if (!puede(membresia.rol, "profesionales.gestionar")) notFound();

  const equipo = await obtenerEquipo(membresia);

  return (
    <div className="max-w-[960px] p-4 md:p-6">
      {equipo ? (
        <EquipoVista
          profesionales={equipo.profesionales}
          miembros={equipo.miembros}
          limite={equipo.limite}
          rutaEquipo={`/panel/${slug}/equipo`}
          miRol={membresia.rol}
          miMiembroId={membresia.id}
          soloLectura={membresia.empresa.estado !== "activa"}
          acciones={{
            crearProfesional: crearProfesional.bind(null, slug),
            editarProfesional: editarProfesional.bind(null, slug),
            cambiarEstadoProfesional: cambiarEstadoProfesional.bind(null, slug),
            invitarMiembro: invitarMiembro.bind(null, slug),
            cambiarRolMiembro: cambiarRolMiembro.bind(null, slug),
            cambiarEstadoMiembro: cambiarEstadoMiembro.bind(null, slug),
          }}
        />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          No se pudo cargar el equipo. Revisa tu conexión y recarga la página.
        </p>
      )}
    </div>
  );
}
