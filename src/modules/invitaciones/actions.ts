"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { registrarError } from "@/lib/auth/invitaciones";
import { exigirUsuario } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

const esquema = z.object({ miembro_id: z.uuid(), aceptar: z.enum(["si", "no"]) });

/** La persona invitada acepta o rechaza. La base verifica que la invitación sea suya. */
export async function responderInvitacion(
  _previo: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  await exigirUsuario();
  const datos = esquema.safeParse({ miembro_id: formData.get("miembro_id"), aceptar: formData.get("aceptar") });
  if (!datos.success) return { error: "No se pudo responder. Recarga la página." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("responder_invitacion", {
    p_miembro: datos.data.miembro_id,
    p_aceptar: datos.data.aceptar === "si",
  });
  if (error) {
    registrarError("responderInvitacion", error);
    return {
      error:
        error.code === "P0002" ? "Esa invitación ya no está disponible." : "No se pudo responder. Intenta de nuevo.",
    };
  }
  revalidatePath("/panel");
  return {};
}
