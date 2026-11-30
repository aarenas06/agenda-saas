"use client";

import { PanelLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { NOMBRE_APP } from "@/lib/marca";
import { rutaItem, type ItemMenu } from "@/lib/navegacion";
import { cn } from "@/lib/utils";
import { IconoModulo } from "./icono-modulo";

const CLAVE = "menu-oculto";

type Props = {
  slug: string;
  negocio: string;
  items: ItemMenu[];
  /** Número en el ítem de Caja (citas que llegaron y están por cobrar). */
  porCobrar?: number;
};

/** Menú lateral: completo (240 px) u oculto a una franja de iconos (68 px). En pantallas angostas va oculto. */
export function MenuLateral({ slug, negocio, items, porCobrar = 0 }: Props) {
  const ruta = usePathname();
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    try {
      // Leer la preferencia guardada solo existe en el navegador; se hace después de montar.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOculto(localStorage.getItem(CLAVE) === "1");
    } catch {}
  }, []);

  function alternar() {
    const nuevo = !oculto;
    setOculto(nuevo);
    try {
      localStorage.setItem(CLAVE, nuevo ? "1" : "0");
    } catch {}
  }

  const operacion = items.filter((i) => i.grupo === "operacion");
  const gestion = items.filter((i) => i.grupo === "gestion");

  return (
    <aside
      aria-label="Módulos"
      data-oculto={oculto}
      className="group/menu flex w-[68px] flex-none flex-col gap-1 overflow-x-hidden overflow-y-auto border-r bg-background p-3 transition-[width] duration-200 motion-reduce:transition-none md:w-60 md:data-[oculto=true]:w-[68px]"
    >
      <div className="mb-2 flex h-12 items-center gap-3 px-1.5">
        <span className="grid size-8 flex-none place-items-center rounded-lg bg-foreground font-semibold text-background">
          {NOMBRE_APP.charAt(0)}
        </span>
        <span className="hidden min-w-0 leading-tight md:block md:group-data-[oculto=true]/menu:hidden">
          <b className="block truncate font-semibold">{NOMBRE_APP}</b>
          <small className="block truncate text-xs text-muted-foreground">{negocio}</small>
        </span>
      </div>

      <nav className="flex flex-col gap-1">
        {operacion.map((i) => (
          <ItemNav key={i.clave} item={i} slug={slug} ruta={ruta} badge={i.clave === "caja" ? porCobrar : 0} />
        ))}
        {gestion.length > 0 ? <div className="mx-1 my-2 h-px bg-border" role="separator" /> : null}
        {gestion.map((i) => (
          <ItemNav key={i.clave} item={i} slug={slug} ruta={ruta} />
        ))}
      </nav>

      <div className="mt-auto hidden md:block">
        <button
          type="button"
          onClick={alternar}
          aria-expanded={!oculto}
          aria-label={oculto ? "Mostrar menú" : "Ocultar menú"}
          title={oculto ? "Mostrar menú" : "Ocultar menú"}
          className="flex h-11 w-full items-center gap-3 whitespace-nowrap rounded-lg px-3 text-zinc-700 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PanelLeft className="size-5 flex-none" aria-hidden="true" />
          <span className="group-data-[oculto=true]/menu:hidden">Ocultar menú</span>
        </button>
      </div>
    </aside>
  );
}

function ItemNav({ item, slug, ruta, badge = 0 }: { item: ItemMenu; slug: string; ruta: string; badge?: number }) {
  const href = rutaItem(slug, item);
  const actual = item.ruta ? ruta === href || ruta.startsWith(`${href}/`) : ruta === href;

  return (
    <Link
      href={href}
      aria-current={actual ? "page" : undefined}
      aria-label={item.texto}
      title={item.texto}
      className={cn(
        "relative flex h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-zinc-700 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        actual && "bg-secondary font-medium text-foreground",
      )}
    >
      <IconoModulo icono={item.icono} className="size-5 flex-none" />
      <span className="hidden truncate md:inline md:group-data-[oculto=true]/menu:hidden">{item.texto}</span>
      {badge > 0 ? (
        <>
          <span className="ml-auto hidden rounded-full bg-warning/10 px-2 text-xs leading-5 text-warning md:inline md:group-data-[oculto=true]/menu:hidden">
            {badge}
          </span>
          <span
            aria-hidden="true"
            className="absolute top-1.5 left-[30px] size-2 rounded-full bg-warning md:hidden md:group-data-[oculto=true]/menu:block"
          />
        </>
      ) : null}
    </Link>
  );
}
