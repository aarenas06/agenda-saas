import type { Metadata } from "next";

import { BarraSuperior } from "@/components/barra-superior";
import { NOMBRE_ROL, puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inicio" };

export default async function PaginaEmpresa({ params }: PageProps<"/panel/[empresa]">) {
  const { empresa: slug } = await params;
  // 404 si el usuario no pertenece a esta empresa. RLS lo impediría de todos modos.
  const membresia = await exigirMembresia(slug);
  const { empresa, rol } = membresia;

  const supabase = await crearClienteServidor();
  const { data: sedes } = await supabase
    .from("sedes")
    .select("id, nombre, direccion")
    .eq("empresa_id", empresa.id)
    .eq("activa", true)
    .order("nombre");

  return (
    <>
      <BarraSuperior titulo={empresa.nombre} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        {empresa.estado === "suspendida" ? (
          <p role="status" className="mb-6 rounded-lg border border-warning/40 px-4 py-3 text-sm text-warning">
            Este negocio está suspendido. Puedes ver tus datos, pero no agendar ni cobrar.
          </p>
        ) : null}

        <h1 className="text-2xl font-semibold">Hola</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Entraste como {NOMBRE_ROL[rol].toLowerCase()}. La agenda llega en la siguiente fase.
        </p>

        {puede(rol, "sedes.ver") ? (
          <section className="mt-8" aria-labelledby="titulo-sedes">
            <h2 id="titulo-sedes" className="text-base font-semibold">
              Sedes
            </h2>
            {sedes && sedes.length > 0 ? (
              <ul className="mt-3 divide-y rounded-lg border">
                {sedes.map((s) => (
                  <li key={s.id} className="px-4 py-3">
                    <p className="text-base">{s.nombre}</p>
                    {s.direccion ? <p className="text-sm text-muted-foreground">{s.direccion}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Aún no hay sedes.</p>
            )}
          </section>
        ) : null}
      </main>
    </>
  );
}
