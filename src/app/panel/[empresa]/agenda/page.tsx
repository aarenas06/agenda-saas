import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { agendarCita, cambiarEstadoCita } from "@/modules/agenda/actions";
import { AgendaVista } from "@/modules/agenda/components/agenda-vista";
import { obtenerDia, rangoDelDia } from "@/modules/agenda/queries";
import { hoyEnColombia, leerDia, minutoActualEnColombia } from "@/modules/agenda/schema";
import { buscarClientesAccion, crearCliente } from "@/modules/clientes/actions";
import { obtenerTextoAutorizacion } from "@/modules/clientes/queries";

export const metadata: Metadata = { title: "Agenda" };

/**
 * Controlador de lectura (GET) de la Agenda:
 * 1. ¿quién eres y puedes verla?  2. leer ?dia= y traer ese día  3. pintar la vista con las acciones.
 */
export default async function PaginaAgenda({ params, searchParams }: PageProps<"/panel/[empresa]/agenda">) {
  const { empresa: slug } = await params;
  const membresia = await exigirMembresia(slug); // sin acceso a este negocio: 404
  if (!puede(membresia.rol, "agenda.ver")) notFound();

  const dia = leerDia((await searchParams).dia);
  const puedeClientes = puede(membresia.rol, "clientes.gestionar");
  const [datos, textoAutorizacion] = await Promise.all([
    obtenerDia(membresia, dia),
    puedeClientes ? obtenerTextoAutorizacion(membresia) : Promise.resolve(null),
  ]);

  return (
    <div className="max-w-[1240px] p-4 md:p-6">
      {datos ? (
        <AgendaVista
          ruta={`/panel/${slug}/agenda`}
          dia={dia}
          hoy={hoyEnColombia()}
          ahora={minutoActualEnColombia()}
          rango={rangoDelDia(datos.profesionales)}
          profesionales={datos.profesionales}
          servicios={datos.servicios}
          citas={datos.citas}
          puedeGestionar={puede(membresia.rol, "agenda.gestionar")}
          soloLectura={membresia.empresa.estado !== "activa"}
          textoAutorizacion={textoAutorizacion}
          acciones={{
            agendar: agendarCita.bind(null, slug),
            cambiarEstado: cambiarEstadoCita.bind(null, slug),
            buscarCliente: buscarClientesAccion.bind(null, slug),
            crearCliente: puedeClientes ? crearCliente.bind(null, slug) : null,
          }}
        />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          No se pudo cargar la agenda. Revisa tu conexión y recarga la página.
        </p>
      )}
    </div>
  );
}
