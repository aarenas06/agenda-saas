import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { cambiarEstadoServicio, guardarServicio } from "@/modules/servicios/actions";
import { ServiciosVista } from "@/modules/servicios/components/servicios-vista";
import { obtenerServicios } from "@/modules/servicios/queries";

export const metadata: Metadata = { title: "Servicios" };

/**
 * Controlador de lectura (GET) de Servicios:
 * 1. ¿quién eres y puedes entrar?  2. traer los datos  3. pintar la vista con las acciones.
 */
export default async function PaginaServicios({ params }: PageProps<"/panel/[empresa]/servicios">) {
  const { empresa: slug } = await params;
  const membresia = await exigirMembresia(slug); // sin acceso a este negocio: 404
  if (!puede(membresia.rol, "servicios.gestionar")) notFound();

  const datos = await obtenerServicios(membresia);

  return (
    <div className="max-w-[960px] p-4 md:p-6">
      {datos ? (
        <ServiciosVista
          servicios={datos.servicios}
          profesionales={datos.profesionales}
          soloLectura={membresia.empresa.estado !== "activa"}
          acciones={{
            guardarServicio: guardarServicio.bind(null, slug),
            cambiarEstadoServicio: cambiarEstadoServicio.bind(null, slug),
          }}
        />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          No se pudieron cargar los servicios. Revisa tu conexión y recarga la página.
        </p>
      )}
    </div>
  );
}
