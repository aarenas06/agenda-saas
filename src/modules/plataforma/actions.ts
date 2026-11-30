"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { exigirSuperAdmin } from "@/lib/auth/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esquemaCambioEstado, esquemaNegocio, type CampoNegocio, type EstadoFormularioNegocio } from "./schema";

const CAMPOS: CampoNegocio[] = [
  "nombre",
  "slug",
  "tipo_negocio",
  "ciudad",
  "celular",
  "documento",
  "plan_id",
  "sede_nombre",
  "sede_direccion",
  "dueno_nombre",
  "dueno_correo",
];

const ENLACE_OCUPADO = "Ese enlace ya lo usa otro negocio. Escribe uno distinto.";

/** Solo código y mensaje: el detalle de PostgREST puede traer la fila completa (celular, cédula). */
function registrar(donde: string, error: { code?: string; message?: string; status?: number } | null | undefined) {
  console.error(`crearNegocio: ${donde}`, error?.code ?? error?.status ?? "", error?.message ?? "");
}

/**
 * Crea un negocio con su sede principal e invita al dueño por correo.
 *
 * 1. Verifica en el servidor que quien pide es super-admin (la base lo vuelve a verificar).
 * 2. Invita al dueño por correo (llave secreta, solo aquí); si ya tiene cuenta activa, solo lo vincula.
 * 3. Crea empresa + sede + dueño en una sola transacción con el cliente del usuario (RLS aplica).
 */
export async function crearNegocio(
  _previo: EstadoFormularioNegocio,
  formData: FormData,
): Promise<EstadoFormularioNegocio> {
  const superAdmin = await exigirSuperAdmin();

  const valores: Partial<Record<CampoNegocio, string>> = {};
  for (const campo of CAMPOS) {
    const v = formData.get(campo);
    if (typeof v === "string") valores[campo] = v;
  }

  const resultado = esquemaNegocio.safeParse(valores);
  if (!resultado.success) {
    const campos: EstadoFormularioNegocio["campos"] = {};
    for (const issue of resultado.error.issues) {
      const campo = issue.path[0] as CampoNegocio;
      if (CAMPOS.includes(campo) && !campos[campo]) campos[campo] = issue.message;
    }
    return { campos, valores };
  }
  const datos = resultado.data;
  const supabase = await crearClienteServidor();

  // Revisar el enlace antes de invitar, para no mandar correos de un negocio que no se va a crear.
  const { data: ocupado, error: errorSlug } = await supabase
    .from("empresas")
    .select("id")
    .eq("slug", datos.slug)
    .maybeSingle();
  if (errorSlug) {
    registrar("revisar slug", errorSlug);
    return { error: "No se pudo guardar. Intenta de nuevo.", valores };
  }
  if (ocupado) return { campos: { slug: ENLACE_OCUPADO }, valores };

  let admin: ReturnType<typeof crearClienteAdmin>;
  try {
    admin = crearClienteAdmin();
  } catch (e) {
    console.error("crearNegocio:", e instanceof Error ? e.message : e);
    return { error: "Falta configurar la llave del servidor para enviar invitaciones. Revisa el README.", valores };
  }

  // Invitar. Si el correo nunca activó su cuenta, Supabase reenvía la invitación;
  // si ya tiene cuenta activa (ej. es dueño de otro negocio), responde email_exists y solo se vincula.
  let duenoId: string | null = null;
  let invitado = false;
  const { data: invitacion, error: errorInvitacion } = await admin.auth.admin.inviteUserByEmail(datos.dueno_correo, {
    data: { nombre_completo: datos.dueno_nombre },
  });

  if (!errorInvitacion && invitacion.user) {
    duenoId = invitacion.user.id;
    invitado = true;
  } else if (errorInvitacion?.code === "email_exists") {
    // Una letra mal escrita podría darle a otra persona acceso de dueño: pedir confirmación explícita.
    if (formData.get("vincular_existente") !== "si") {
      return {
        confirmarVinculo: true,
        error: "Ese correo ya tiene cuenta. Revisa que sea del dueño y marca la casilla para vincularlo.",
        valores,
      };
    }
    const { data: existente, error: errorBusqueda } = await admin.rpc("usuario_por_correo", {
      p_correo: datos.dueno_correo,
    });
    if (errorBusqueda || !existente) {
      registrar("buscar usuario", errorBusqueda);
      return { error: "No se pudo guardar. Intenta de nuevo.", valores };
    }
    duenoId = existente;
  } else {
    registrar("invitar", errorInvitacion);
    if (errorInvitacion?.status === 429) {
      return { error: "Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo.", valores };
    }
    return { error: "No se pudo enviar la invitación. Revisa el correo e intenta de nuevo.", valores };
  }

  const { error: errorCrear } = await supabase.rpc("crear_empresa", {
    p_nombre: datos.nombre,
    p_slug: datos.slug,
    p_tipo_negocio: datos.tipo_negocio,
    p_ciudad: datos.ciudad,
    p_celular: datos.celular,
    p_documento: datos.documento,
    p_plan_id: datos.plan_id,
    p_sede_nombre: datos.sede_nombre,
    p_sede_direccion: datos.sede_direccion,
    p_dueno_id: duenoId,
  });
  if (errorCrear) {
    registrar("crear_empresa", errorCrear);
    if (invitado) await descartarInvitacion(admin, duenoId);
    if (errorCrear.code === "23505") return { campos: { slug: ENLACE_OCUPADO }, valores };
    return { error: "No se pudo crear el negocio. Intenta de nuevo.", valores };
  }

  // Usar la llave secreta también deja rastro en auditoría (sin el correo: solo id y negocio).
  const { error: errorAuditoria } = await admin.from("auditoria").insert({
    usuario_id: superAdmin.id,
    rol_db: "service_role/panel-plataforma",
    tabla: "auth.users",
    registro_id: duenoId,
    accion: invitado ? "INSERT" : "UPDATE",
    despues: { motivo: invitado ? "invitacion_dueno" : "vinculo_dueno_existente", slug: datos.slug },
  });
  if (errorAuditoria) registrar("auditoría de invitación", errorAuditoria);

  revalidatePath("/admin");
  redirect(`/admin?creado=${encodeURIComponent(datos.slug)}${invitado ? "&invitado=1" : ""}`);
}

/**
 * Si el negocio no se pudo crear, borra la cuenta recién invitada para no dejarla
 * suelta: solo si nunca activó su cuenta y no pertenece a ningún negocio.
 */
async function descartarInvitacion(admin: ReturnType<typeof crearClienteAdmin>, usuarioId: string) {
  const { count, error } = await admin
    .from("miembros")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", usuarioId);
  if (error || count !== 0) return;
  const { data } = await admin.auth.admin.getUserById(usuarioId);
  if (!data.user || data.user.email_confirmed_at || data.user.last_sign_in_at) return;
  const { error: errorBorrar } = await admin.auth.admin.deleteUser(usuarioId);
  if (errorBorrar) registrar("descartar invitación", errorBorrar);
}

/** Suspende (solo lectura) o reactiva un negocio. */
export async function cambiarEstadoNegocio(
  _previo: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  await exigirSuperAdmin();

  const resultado = esquemaCambioEstado.safeParse({
    empresa_id: formData.get("empresa_id"),
    estado: formData.get("estado"),
  });
  if (!resultado.success) return { error: "No se pudo cambiar el estado. Recarga la página." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("empresas")
    .update({ estado: resultado.data.estado })
    .eq("id", resultado.data.empresa_id)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("cambiarEstadoNegocio", error.code, error.message);
    return { error: "No se pudo cambiar el estado. Intenta de nuevo." };
  }

  revalidatePath("/admin");
  return {};
}
