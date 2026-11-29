import type { Metadata } from "next";

import { destinoSeguro } from "@/lib/formato";
import { NOMBRE_APP } from "@/lib/marca";
import { FormularioIngreso } from "@/modules/auth/components/formulario-ingreso";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaIngreso({ searchParams }: PageProps<"/ingresar">) {
  const { siguiente } = await searchParams;
  const destino = typeof siguiente === "string" ? destinoSeguro(siguiente) : undefined;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <p className="text-sm text-muted-foreground">{NOMBRE_APP}</p>
      <h1 className="mt-2 text-2xl font-semibold">Entra a tu negocio</h1>
      <p className="mt-2 text-base text-muted-foreground">Usa el correo con el que te invitaron.</p>
      <div className="mt-8">
        <FormularioIngreso siguiente={destino} />
      </div>
    </main>
  );
}
