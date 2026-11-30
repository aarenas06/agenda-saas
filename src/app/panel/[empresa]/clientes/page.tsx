import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { anonimizarCliente, buscarClientesAccion, crearCliente, editarCliente } from "@/modules/clientes/actions";
import { ClientesVista } from "@/modules/clientes/components/clientes-vista";
import { buscarClientes, obtenerTextoAutorizacion } from "@/modules/clientes/queries";

export const metadata: Metadata = { title: "Clientes" };

/**
 * Controlador de lectura (GET) de Clientes:
 * 1. ¿quién eres y puedes entrar?  2. primera página y texto de autorización  3. pintar la vista.
 * La búsqueda va por POST (buscarClientesAccion) para que un celular no quede en la URL.
 */
export default async function PaginaClientes({ params }: PageProps<"/panel/[empresa]/clientes">) {
  const { empresa: slug } = await params;
  const membresia = await exigirMembresia(slug); // sin acceso a este negocio: 404
  if (!puede(membresia.rol, "clientes.ver")) notFound();

  const [datos, textoAutorizacion] = await Promise.all([
    buscarClientes(membresia, ""),
    obtenerTextoAutorizacion(membresia),
  ]);

  return (
    <div className="max-w-[960px] p-4 md:p-6">
      {datos ? (
        <ClientesVista
          clientes={datos.clientes}
          hayMas={datos.hayMas}
          profesionales={datos.profesionales}
          textoAutorizacion={textoAutorizacion}
          soloLectura={membresia.empresa.estado !== "activa"}
          puedeAnonimizar={puede(membresia.rol, "clientes.anonimizar")}
          acciones={{
            buscar: buscarClientesAccion.bind(null, slug),
            crearCliente: crearCliente.bind(null, slug),
            editarCliente: editarCliente.bind(null, slug),
            anonimizarCliente: anonimizarCliente.bind(null, slug),
          }}
        />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          No se pudieron cargar los clientes. Revisa tu conexión y recarga la página.
        </p>
      )}
    </div>
  );
}
