import "server-only";

import { crearClienteServidor } from "@/lib/supabase/server";

/** Lecturas del panel de plataforma. Quien llama ya pasó por exigirSuperAdmin(); RLS lo vuelve a limitar. */

export async function listarNegocios() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("empresas")
    .select("id, nombre, slug, ciudad, estado, tipo_negocio, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("listarNegocios", error.code, error.message);
    return null;
  }
  return data;
}

export async function listarPlanesActivos() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("planes").select("id, nombre").eq("activo", true).order("nombre");
  if (error) {
    console.error("listarPlanesActivos", error.code, error.message);
    return [];
  }
  return data;
}
