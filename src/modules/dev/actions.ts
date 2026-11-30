"use server";

import { notFound, redirect } from "next/navigation";

import { crearClienteServidor } from "@/lib/supabase/server";
import { USUARIOS_DEMO } from "./catalogo";
import { esEntornoDev } from "./entorno";

// Contraseña de los usuarios de supabase/seed.sql (solo existen en la base local).
const CONTRASENA_SEED = "Demo12345";

/** Cambia de usuario de prueba con un toque. Solo en desarrollo con Supabase local. */
export async function entrarComo(formData: FormData): Promise<void> {
  if (!esEntornoDev()) notFound();

  const usuario = USUARIOS_DEMO.find((u) => u.correo === formData.get("correo"));
  if (!usuario) redirect("/dev?error=usuario");

  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email: usuario.correo, password: CONTRASENA_SEED });
  if (error) redirect("/dev?error=seed");

  redirect(usuario.destino);
}

export async function salirDev(): Promise<void> {
  if (!esEntornoDev()) notFound();
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/dev");
}
