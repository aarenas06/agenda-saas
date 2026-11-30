import "server-only";

import type { Membresia } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { MEDIOS_AUTORIZACION, armarTexto, type MedioAutorizacion } from "./autorizacion";

export const POR_PAGINA = 50;

export type ClienteVista = {
  id: string;
  nombre: string;
  celular: string | null;
  correo: string | null;
  cumpleanos: string | null;
  profesionalPreferidoId: string | null;
  nota: string | null;
  /** Última autorización otorgada: cuándo y cómo. */
  autorizacion: { fecha: string; medio: string } | null;
};

/**
 * Clientes activos del negocio. Con `busqueda` (ya limpia: solo letras, números y espacios)
 * filtra por nombre, o por celular si son solo números. Máximo POR_PAGINA.
 */
export async function buscarClientes(membresia: Membresia, busqueda: string) {
  const supabase = await crearClienteServidor();
  const empresaId = membresia.empresa.id;

  let consulta = supabase
    .from("clientes")
    .select("id, nombre, celular, correo, cumpleanos, profesional_preferido_id, nota")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .order("nombre")
    .limit(POR_PAGINA + 1);
  if (busqueda) {
    consulta = /^\d+$/.test(busqueda.replace(/\s/g, ""))
      ? consulta.ilike("celular", `%${busqueda.replace(/\s/g, "")}%`)
      : consulta.ilike("nombre", `%${busqueda}%`);
  }

  const [clientes, profesionales] = await Promise.all([
    consulta,
    supabase.from("profesionales").select("id, nombre").eq("empresa_id", empresaId).eq("activo", true).order("nombre"),
  ]);
  if (clientes.error || profesionales.error) {
    console.error("buscarClientes", clientes.error?.code, profesionales.error?.code);
    return null;
  }

  const hayMas = clientes.data.length > POR_PAGINA;
  const filas = clientes.data.slice(0, POR_PAGINA);

  // Última autorización otorgada de cada cliente de la página.
  const ids = filas.map((c) => c.id);
  const { data: autorizaciones } = ids.length
    ? await supabase
        .from("autorizaciones_datos")
        .select("cliente_id, medio, created_at")
        .eq("empresa_id", empresaId)
        .eq("otorgada", true)
        .in("cliente_id", ids)
        .order("created_at", { ascending: false })
    : { data: [] };
  const ultima = new Map<string, { fecha: string; medio: string }>();
  for (const a of autorizaciones ?? []) {
    if (!ultima.has(a.cliente_id)) {
      ultima.set(a.cliente_id, {
        fecha: a.created_at,
        medio: MEDIOS_AUTORIZACION[a.medio as MedioAutorizacion] ?? "En línea",
      });
    }
  }

  return {
    hayMas,
    profesionales: profesionales.data,
    clientes: filas.map<ClienteVista>((c) => ({
      id: c.id,
      nombre: c.nombre,
      celular: c.celular,
      correo: c.correo,
      cumpleanos: c.cumpleanos,
      profesionalPreferidoId: c.profesional_preferido_id,
      nota: c.nota,
      autorizacion: ultima.get(c.id) ?? null,
    })),
  };
}

/** Texto vigente de la autorización, con el nombre del negocio (el mismo que guardará la base). */
export async function obtenerTextoAutorizacion(membresia: Membresia): Promise<string | null> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("textos_autorizacion").select("plantilla").eq("vigente", true).maybeSingle();
  if (error || !data) {
    console.error("obtenerTextoAutorizacion", error?.code);
    return null;
  }
  return armarTexto(data.plantilla, membresia.empresa.nombre);
}
