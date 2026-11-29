import Link from "next/link";

export default function NoEncontrado() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-semibold">No encontramos esta página</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Puede que el enlace esté mal o que no tengas acceso a este negocio.
      </p>
      <Link href="/panel" className="mt-6 text-base underline underline-offset-4">
        Volver a tus negocios
      </Link>
    </main>
  );
}
