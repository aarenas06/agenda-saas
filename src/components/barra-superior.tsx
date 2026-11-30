import Link from "next/link";

import { Button } from "@/components/ui/button";
import { NOMBRE_APP } from "@/lib/marca";
import { esEntornoDev } from "@/modules/dev/entorno";
import { salir } from "@/modules/auth/actions";

export function BarraSuperior({ titulo, href = "/panel" }: { titulo?: string; href?: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4">
        <Link href={href} className="truncate text-base font-semibold">
          {titulo ?? NOMBRE_APP}
        </Link>
        <div className="flex items-center gap-1">
          {esEntornoDev() ? (
            <Button asChild variant="ghost" size="sm" className="text-warning">
              <Link href="/dev">Dev</Link>
            </Button>
          ) : null}
          <form action={salir}>
            <Button type="submit" variant="ghost" size="sm">
              Salir
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
