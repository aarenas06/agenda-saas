"use server";

// Acciones de Clientes (los POST). Cada función exportada es una URL pública:
// todas empiezan revisando el permiso. Son datos personales (Ley 1581).

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { crearClienteServidor } from "@/lib/supabase/server";
import { buscarClientes, type ClienteVista } from "./queries";
import {
  CAMPOS_CLIENTE,
  esquemaAnonimizar,
  esquemaEditarCliente,
  esquemaNuevoCliente,
  limpiarBusqueda,
  type CampoCliente,
} from "./schema";

export type ResultadoBusqueda = { busqueda: string; clientes: ClienteVista[]; hayMas: boolean; error?: string };

/**
 * Buscar por nombre o celular. Va por POST (no en la URL) para que un celular buscado
 * no quede en el historial del navegador ni en los registros del servidor.
 * Solo lectura: funciona aunque el negocio esté suspendido.
 */
export async function buscarClientesAccion(
  slug: string,
  _previo: ResultadoBusqueda | null,
  formData: FormData,
): Promise<ResultadoBusqueda | null> {
  const membresia = await exigirMembresia(slug);
  if (!puede(membresia.rol, "clientes.ver")) return { busqueda: "", clientes: [], hayMas: false, error: MENSAJES.sinPermiso };

  const busqueda = limpiarBusqueda(formData.get("q"));
  if (!busqueda) return null; // vacía: vuelve a la lista normal
  const datos = await buscarClientes(membresia, busqueda);
  if (!datos) return { busqueda, clientes: [], hayMas: false, error: "No se pudo buscar. Intenta de nuevo." };
  return { busqueda, clientes: datos.clientes, hayMas: datos.hayMas };
}

const ruta = (slug: string) => `/panel/${slug}/clientes`;
const CELULAR_REPETIDO = "Ya tienes un cliente con ese celular. Búscalo en la lista.";

function textoDeError(codigo?: string) {
  if (codigo === "23503") return "Ese profesional ya no está disponible. Elige otro.";
  if (codigo === "42501") return MENSAJES.sinPermiso;
  return MENSAJES.noGuardo;
}

/** Crear un cliente con su autorización de datos (las dos cosas o ninguna). */
export async function crearCliente(
  slug: string,
  _previo: EstadoFormulario<CampoCliente>,
  formData: FormData,
): Promise<EstadoFormulario<CampoCliente>> {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "clientes.gestionar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar (la autorización es obligatoria)
  const { datos, respuesta } = leerFormulario(esquemaNuevoCliente, formData, CAMPOS_CLIENTE);
  if (!datos) return respuesta;

  // 3. Guardar: la base pone el texto vigente de la autorización, la fecha y quién la registró
  const supabase = await crearClienteServidor();
  const { data: nuevoId, error } = await supabase.rpc("crear_cliente", {
    p_empresa: membresia.empresa.id,
    p_nombre: datos.nombre,
    p_celular: datos.celular,
    p_correo: datos.correo,
    p_cumpleanos: datos.cumpleanos,
    p_profesional: datos.profesional_preferido_id,
    p_nota: datos.nota,
    p_medio: datos.medio,
  });
  if (error) {
    registrarError("crearCliente", error);
    if (error.code === "23505") return conError(formData, CAMPOS_CLIENTE, CELULAR_REPETIDO, "celular");
    return conError(formData, CAMPOS_CLIENTE, textoDeError(error.code));
  }

  // 4. Listo
  return { ...listo(ruta(slug), `${datos.nombre} quedó guardado con su autorización.`), id: nuevoId };
}

/** Corregir los datos de un cliente (derecho de rectificación). */
export async function editarCliente(
  slug: string,
  _previo: EstadoFormulario<CampoCliente>,
  formData: FormData,
): Promise<EstadoFormulario<CampoCliente>> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "clientes.gestionar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaEditarCliente, formData, CAMPOS_CLIENTE);
  if (!datos) return respuesta;
  const { id, ...cambios } = datos;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("clientes")
    .update(cambios)
    .eq("id", id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("editarCliente", error);
    if (error?.code === "23505") return conError(formData, CAMPOS_CLIENTE, CELULAR_REPETIDO, "celular");
    return conError(formData, CAMPOS_CLIENTE, error ? textoDeError(error.code) : MENSAJES.sinPermiso);
  }

  return listo(ruta(slug), "Datos del cliente actualizados.");
}

/** El cliente pidió borrar sus datos: se anonimiza. Solo el dueño. No se puede deshacer. */
export async function anonimizarCliente(
  slug: string,
  _previo: EstadoFormulario<"confirmo">,
  formData: FormData,
): Promise<EstadoFormulario<"confirmo">> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "clientes.anonimizar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaAnonimizar, formData, ["confirmo"]);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("anonimizar_cliente", { p_cliente: datos.id });
  if (error) {
    registrarError("anonimizarCliente", error);
    if (error.code === "P0002") return { error: "Ese cliente ya no está disponible. Recarga la página." };
    return { error: textoDeError(error.code) };
  }

  return listo(ruta(slug), "Datos del cliente borrados. Sus ventas pasadas quedan como «Cliente anonimizado».");
}
