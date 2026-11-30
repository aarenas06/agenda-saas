import type { Metadata } from "next";
import Link from "next/link";

import { NOMBRE_APP } from "@/lib/marca";
import { FormularioConfirmacion } from "@/modules/auth/components/formulario-confirmacion";
import { esquemaConfirmacion } from "@/modules/auth/schema";

// no-referrer: el token del enlace no se filtra a otras páginas.
export const metadata: Metadata = { title: "Activar cuenta", robots: { index: false }, referrer: "no-referrer" };

/**
 * Destino del enlace que llega por correo. No canjea el token al abrir la
 * página (los antivirus de correo abren los enlaces); lo canjea el botón.
 */
export default async function PaginaConfirmar({ searchParams }: PageProps<"/auth/confirmar">) {
  const { token_hash, type } = await searchParams;
  const enlace = esquemaConfirmacion.safeParse({ token_hash, type });

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <p className="text-sm text-muted-foreground">{NOMBRE_APP}</p>
      {enlace.success ? (
        <>
          <h1 className="mt-2 text-2xl font-semibold">Te invitaron a tu negocio</h1>
          <p className="mt-2 text-base text-muted-foreground">Toca continuar para crear tu contraseña.</p>
          <div className="mt-8">
            <FormularioConfirmacion tokenHash={enlace.data.token_hash} tipo={enlace.data.type} />
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-2 text-2xl font-semibold">Enlace no válido</h1>
          <p className="mt-2 text-base text-muted-foreground">
            Abre el enlace completo del correo o pide uno nuevo a quien te invitó.
          </p>
          <Link href="/ingresar" className="mt-8 text-base underline underline-offset-4">
            Ir a entrar
          </Link>
        </>
      )}
    </main>
  );
}
