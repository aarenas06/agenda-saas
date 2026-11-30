"use server";

import { redirect } from "next/navigation";

import { destinoSeguro } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/server";
import { puedeCrearContrasena } from "./reglas";
import {
  esquemaConfirmacion,
  esquemaContrasena,
  esquemaIngreso,
  type EstadoConfirmacion,
  type EstadoContrasena,
  type EstadoIngreso,
} from "./schema";

const MENSAJE_GENERICO = "Correo o contraseña incorrectos";

export async function ingresar(_previo: EstadoIngreso, formData: FormData): Promise<EstadoIngreso> {
  const resultado = esquemaIngreso.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    siguiente: formData.get("siguiente") ?? undefined,
  });

  if (!resultado.success) {
    const campos: EstadoIngreso["campos"] = {};
    for (const issue of resultado.error.issues) {
      const campo = issue.path[0];
      if ((campo === "email" || campo === "password") && !campos[campo]) campos[campo] = issue.message;
    }
    return { campos, email: String(formData.get("email") ?? "") };
  }

  const { email, password, siguiente } = resultado.data;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Mensaje genérico: no revelar si el correo existe.
    if (error.status === 429) {
      return { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.", email };
    }
    // Sin respuesta del servidor de autenticación (caído o sin red).
    if (!error.status || error.status >= 500) {
      return { error: "No pudimos conectar. Revisa tu internet e inténtalo de nuevo.", email };
    }
    return { error: MENSAJE_GENERICO, email };
  }

  redirect(destinoSeguro(siguiente));
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/ingresar");
}

/**
 * Canjea el enlace del correo (invitación o recuperación) por una sesión.
 * Se hace con un botón y no al abrir el enlace, para que los antivirus de
 * correo que "visitan" los enlaces no gasten el token de un solo uso.
 */
export async function confirmarEnlace(_previo: EstadoConfirmacion, formData: FormData): Promise<EstadoConfirmacion> {
  const resultado = esquemaConfirmacion.safeParse({
    token_hash: formData.get("token_hash"),
    type: formData.get("type"),
  });
  if (!resultado.success) {
    return { error: "El enlace no es válido. Pide uno nuevo a quien te invitó." };
  }

  const supabase = await crearClienteServidor();

  // No reemplazar en silencio una sesión abierta: alguien podría mandarte un
  // enlace suyo para que termines trabajando dentro de su cuenta.
  const { data: actual } = await supabase.auth.getClaims();
  if (actual?.claims?.sub) {
    const correo = typeof actual.claims.email === "string" ? actual.claims.email : "otra cuenta";
    return { error: `Ya tienes la sesión abierta como ${correo}. Sal primero y vuelve a abrir el enlace.` };
  }

  const { error } = await supabase.auth.verifyOtp(resultado.data);
  if (error) {
    if (!error.status || error.status >= 500) {
      return { error: "No pudimos conectar. Revisa tu internet e inténtalo de nuevo." };
    }
    return { error: "El enlace venció o ya se usó. Pide uno nuevo a quien te invitó." };
  }

  redirect("/cuenta/contrasena");
}

export async function definirContrasena(_previo: EstadoContrasena, formData: FormData): Promise<EstadoContrasena> {
  const resultado = esquemaContrasena.safeParse({
    password: formData.get("password"),
    confirmacion: formData.get("confirmacion"),
  });
  if (!resultado.success) {
    const campos: EstadoContrasena["campos"] = {};
    for (const issue of resultado.error.issues) {
      const campo = issue.path[0];
      if ((campo === "password" || campo === "confirmacion") && !campos[campo]) campos[campo] = issue.message;
    }
    return { campos };
  }

  const supabase = await crearClienteServidor();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims?.sub) redirect("/ingresar");
  // Sin la contraseña actual, solo justo después de abrir el enlace del correo.
  if (!puedeCrearContrasena(sesion.claims.amr)) {
    return { error: "Este paso venció. Vuelve a abrir el enlace del correo o pide uno nuevo." };
  }

  const { error } = await supabase.auth.updateUser({ password: resultado.data.password });
  if (error) {
    if (error.code === "weak_password") {
      return { campos: { password: "Esa contraseña es muy fácil de adivinar. Usa otra." } };
    }
    if (error.code === "same_password") {
      return { campos: { password: "Usa una contraseña distinta a la anterior." } };
    }
    if (error.code === "reauthentication_needed") {
      return { error: "Por seguridad, vuelve a abrir el enlace del correo e inténtalo de nuevo." };
    }
    console.error("definirContrasena", error.code, error.status);
    return { error: "No se pudo guardar la contraseña. Intenta de nuevo." };
  }

  redirect("/panel");
}
