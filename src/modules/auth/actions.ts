"use server";

import { redirect } from "next/navigation";

import { destinoSeguro } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esquemaIngreso, type EstadoIngreso } from "./schema";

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
