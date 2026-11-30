import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { entrarComo, salirDev } from "@/modules/dev/actions";
import { MODULOS, SLUG_DEMO, USUARIOS_DEMO, type EstadoModulo } from "@/modules/dev/catalogo";
import { esEntornoDev } from "@/modules/dev/entorno";

export const metadata: Metadata = { title: "Desarrollo", robots: { index: false } };

const ESTADO: Record<EstadoModulo, { texto: string; clase: string }> = {
  listo: { texto: "Listo", clase: "text-success" },
  en_pr: { texto: "En revisión", clase: "text-warning" },
  pendiente: { texto: "Pendiente", clase: "text-muted-foreground" },
};

const ERRORES: Record<string, string> = {
  seed: "No se pudo entrar. ¿Corriste npm run db:reset para cargar los usuarios de prueba?",
  usuario: "Ese usuario no está en la lista de prueba.",
};

const HERRAMIENTAS = [
  { url: "http://127.0.0.1:54324", texto: "Mailpit", detalle: "Correos que manda la app (invitaciones)" },
  { url: "http://127.0.0.1:54323", texto: "Supabase Studio", detalle: "Tablas, usuarios y auditoría" },
];

const COMANDOS = [
  { cmd: "npm run verificar", detalle: "Lint, tipos y pruebas unitarias" },
  { cmd: "npm run db:test", detalle: "Pruebas de la base: aislamiento, roles, auditoría" },
  { cmd: "npm run db:reset", detalle: "Vuelve la base local a los datos de prueba" },
];

/** Panel de desarrollo: solo en tu computador (modo dev + Supabase local). En Vercel da 404. */
export default async function PaginaDev({ searchParams }: PageProps<"/dev">) {
  if (!esEntornoDev()) notFound();

  const { error } = await searchParams;
  const usuario = await obtenerUsuario();
  const llaveServidor = (process.env.SUPABASE_SECRET_KEY ?? "").length >= 20;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <p className="text-sm text-warning">Solo en tu computador</p>
      <h1 className="mt-1 text-2xl font-semibold">Desarrollo</h1>

      <dl className="mt-6 grid gap-2 rounded-lg border px-4 py-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Sesión</dt>
          <dd className="break-words">{usuario?.email ?? "Sin sesión"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Llave del servidor (invitaciones)</dt>
          <dd className={llaveServidor ? "text-success" : "text-destructive"}>
            {llaveServidor ? "Configurada" : "Falta SUPABASE_SECRET_KEY en .env"}
          </dd>
        </div>
      </dl>

      {typeof error === "string" && ERRORES[error] ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {ERRORES[error]}
        </p>
      ) : null}

      <section className="mt-8" aria-labelledby="titulo-usuarios">
        <div className="flex items-center justify-between gap-4">
          <h2 id="titulo-usuarios" className="text-base font-semibold">
            Entrar como
          </h2>
          {usuario ? (
            <form action={salirDev}>
              <Button type="submit" variant="ghost" size="sm">
                Salir
              </Button>
            </form>
          ) : null}
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {USUARIOS_DEMO.map((u) => (
            <li key={u.correo}>
              <form action={entrarComo}>
                <input type="hidden" name="correo" value={u.correo} />
                <button
                  type="submit"
                  className="flex min-h-11 w-full flex-col items-start rounded-lg border px-4 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="text-base font-medium">{u.rol}</span>
                  <span className="text-sm text-muted-foreground">
                    {u.correo}
                    {usuario?.email === u.correo ? " · actual" : ""}
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="titulo-modulos">
        <h2 id="titulo-modulos" className="text-base font-semibold">
          Módulos
        </h2>
        <ul className="mt-3 flex flex-col gap-3">
          {MODULOS.map((m) => (
            <li key={m.nombre} className="rounded-lg border px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-base font-medium">{m.nombre}</p>
                <p className="text-sm">
                  <span className="text-muted-foreground">{m.fase} · </span>
                  <span className={ESTADO[m.estado].clase}>{ESTADO[m.estado].texto}</span>
                </p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{m.descripcion}</p>
              {m.rutas.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-1">
                  {m.rutas.map((r) => {
                    const ruta = r.ruta.replace("{empresa}", SLUG_DEMO);
                    return (
                      <li key={r.ruta} className="text-sm">
                        <Link href={ruta} className="underline underline-offset-4">
                          {r.texto}
                        </Link>{" "}
                        <span className="text-muted-foreground">
                          {ruta} · {r.quien}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {m.probar?.length ? (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer">Qué probar a mano</summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                    {m.probar.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 grid gap-8 sm:grid-cols-2">
        <div>
          <h2 className="text-base font-semibold">Herramientas</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {HERRAMIENTAS.map((h) => (
              <li key={h.url}>
                <a href={h.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  {h.texto}
                </a>
                <span className="block text-muted-foreground">{h.detalle}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-base font-semibold">Pruebas automáticas</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {COMANDOS.map((c) => (
              <li key={c.cmd}>
                <code className="rounded bg-muted px-1.5 py-0.5">{c.cmd}</code>
                <span className="block text-muted-foreground">{c.detalle}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
