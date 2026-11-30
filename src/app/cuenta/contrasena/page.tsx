import type { Metadata } from "next";
import Link from "next/link";

import { obtenerClaims } from "@/lib/auth/sesion";
import { NOMBRE_APP } from "@/lib/marca";
import { FormularioContrasena } from "@/modules/auth/components/formulario-contrasena";
import { puedeCrearContrasena } from "@/modules/auth/reglas";

export const metadata: Metadata = { title: "Crear contraseña" };

export default async function PaginaContrasena() {
  const claims = await obtenerClaims();
  const correo = typeof claims.email === "string" ? claims.email : null;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <p className="text-sm text-muted-foreground">{NOMBRE_APP}</p>
      {puedeCrearContrasena(claims.amr) ? (
        <>
          <h1 className="mt-2 text-2xl font-semibold">Crea tu contraseña</h1>
          {correo ? (
            <p className="mt-4 rounded-lg border px-4 py-3 text-base">
              Cuenta: <span className="font-semibold break-words">{correo}</span>
              <span className="mt-1 block text-sm text-muted-foreground">Si no es tu correo, no sigas y sal.</span>
            </p>
          ) : null}
          <div className="mt-8">
            <FormularioContrasena />
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-2 text-2xl font-semibold">Abre el enlace del correo</h1>
          <p className="mt-2 text-base text-muted-foreground">
            Para crear tu contraseña usa el enlace que te llegó al correo. Si venció, pide uno nuevo a quien te invitó.
          </p>
          <Link href="/panel" className="mt-8 text-base underline underline-offset-4">
            Ir a mi negocio
          </Link>
        </>
      )}
    </main>
  );
}
