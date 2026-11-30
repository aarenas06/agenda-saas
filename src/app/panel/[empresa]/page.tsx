import { ChevronRight, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AvisoVistaPrevia } from "@/components/aviso-vista-previa";
import { exigirMembresia } from "@/lib/auth/sesion";
import { formatearCOP } from "@/lib/formato";
import { menuPara, moduloPara, rutaItem } from "@/lib/navegacion";
import { cn } from "@/lib/utils";
import {
  CAJA_EJEMPLO,
  PROFESIONALES,
  citasEjemplo,
  cobrosEjemplo,
  existenciasDe,
  hora,
  item,
  rankingProfesionales,
  totalVentas,
  ventasPorMetodo,
  ventasPorTipo,
} from "@/modules/demo/datos";

export const metadata: Metadata = { title: "Inicio" };

const VENTAS_SEMANA_PASADA = 98000;

export default async function PaginaInicio({ params }: PageProps<"/panel/[empresa]">) {
  const { empresa: slug } = await params;
  const { rol } = await exigirMembresia(slug);

  // Cajero y profesional no tienen Inicio: van a su primer módulo (Agenda).
  const modulo = moduloPara(rol, "");
  if (!modulo) redirect(rutaItem(slug, menuPara(rol)[0]));

  const citas = citasEjemplo();
  const cobros = cobrosEjemplo();
  const ventas = totalVentas(cobros);
  const dif = ventas - VENTAS_SEMANA_PASADA;
  const ranking = rankingProfesionales(cobros);
  const [mejor] = ranking;
  const porAtender = citas.filter((c) => c.estado === "agendada").length;
  const porCobrar = citas.filter((c) => c.estado === "llego").length;
  const proximas = citas
    .filter((c) => c.estado !== "pagada")
    .sort((a, b) => a.inicio - b.inicio)
    .slice(0, 5);
  const shampoo = existenciasDe("p2", cobros);
  const hoy = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Bogota",
  }).format(new Date());

  return (
    <div className="max-w-[1240px] p-4 md:p-6">
      <AvisoVistaPrevia fase={modulo.fase} />

      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Hoy</h1>
          <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">{hoy}</p>
        </div>
        <div className="inline-flex rounded-lg bg-secondary p-0.5" role="group" aria-label="Periodo">
          <button
            type="button"
            aria-pressed="true"
            className="h-10 rounded-md bg-background px-3 text-sm shadow-[0_0_0_1px_var(--border)]"
          >
            Hoy
          </button>
          <button
            type="button"
            disabled
            title="Llega con Reportes"
            className="h-10 rounded-md px-3 text-sm text-muted-foreground"
          >
            Semana
          </button>
          <button
            type="button"
            disabled
            title="Llega con Reportes"
            className="h-10 rounded-md px-3 text-sm text-muted-foreground"
          >
            Mes
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra
          etiqueta="Ventas"
          valor={formatearCOP(ventas)}
          detalle={`${cobros.length} cobros · ${formatearCOP(Math.abs(dif))} ${dif >= 0 ? "más" : "menos"} que la semana pasada`}
        />
        <Cifra
          etiqueta="Citas"
          valor={String(citas.length)}
          detalle={`${porAtender} por atender · ${porCobrar} por cobrar`}
          href={`/panel/${slug}/agenda`}
        />
        <Cifra
          etiqueta="Caja"
          valor={CAJA_EJEMPLO.abierta ? "Abierta" : "Cerrada"}
          detalle={`Desde ${CAJA_EJEMPLO.desde} · base ${formatearCOP(CAJA_EJEMPLO.base)}`}
          tono={CAJA_EJEMPLO.abierta ? "ok" : "apagado"}
          href={`/panel/${slug}/caja`}
        />
        <Cifra
          etiqueta="Más servicios"
          valor={mejor[1] ? mejor[0] : "—"}
          detalle={
            mejor[1]
              ? `${mejor[1]} ${mejor[1] === 1 ? "servicio" : "servicios"} · ${formatearCOP(mejor[2])}`
              : "Aún sin servicios hoy"
          }
        />
      </div>

      {shampoo <= 2 ? (
        <Link
          href={`/panel/${slug}/inventario`}
          className="mt-4 flex w-full items-center gap-2 rounded-lg bg-warning/10 px-4 py-2.5 text-sm text-warning"
        >
          <Package className="size-[18px] flex-none" aria-hidden="true" />
          <span className="flex-1">Shampoo: quedan {shampoo}. Revisa el inventario antes de que se acabe.</span>
          <ChevronRight className="size-[18px] flex-none" aria-hidden="true" />
        </Link>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border p-4">
          <h2 className="mb-3 text-base font-medium">Ventas por método</h2>
          <Barras filas={ventasPorMetodo(cobros).filter(([m]) => m !== "Otro")} />
          <h2 className="mt-4 mb-3 text-base font-medium">Por tipo</h2>
          <Barras filas={ventasPorTipo(cobros)} />
        </section>

        <section className="rounded-lg border p-4">
          <h2 className="mb-3 text-base font-medium">Profesionales hoy</h2>
          {ranking.map(([nombre, n, v], i) => (
            <div key={nombre} className="flex min-h-13 items-center gap-3 border-t first:border-t-0">
              <span className="grid size-6 flex-none place-items-center rounded-full bg-secondary text-xs font-semibold">
                {i + 1}
              </span>
              <span className="flex-1">
                <b className="font-medium">{nombre}</b>
                <span className="ml-1.5 text-sm text-muted-foreground">
                  {n} {n === 1 ? "servicio" : "servicios"}
                </span>
              </span>
              <span className="cifra">{formatearCOP(v)}</span>
            </div>
          ))}

          <h2 className="mt-4 mb-3 flex items-center justify-between text-base font-medium">
            Próximas citas
            <Link
              href={`/panel/${slug}/agenda`}
              className="text-sm font-normal text-muted-foreground underline underline-offset-3"
            >
              Abrir agenda
            </Link>
          </h2>
          {proximas.map((c) => (
            <div key={c.id} className="flex min-h-13 items-center gap-3 border-t first:border-t-0">
              <span className="cifra w-18 flex-none text-sm text-muted-foreground">{hora(c.inicio)}</span>
              <span className="min-w-0 flex-1">
                <b className="font-medium">{c.cliente}</b>
                <span className="ml-1.5 text-sm text-muted-foreground">
                  {item(c.servicio).nombre} · {PROFESIONALES[c.pro]}
                </span>
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs whitespace-nowrap",
                  c.estado === "llego" ? "bg-warning/10 text-warning" : "bg-secondary text-muted-foreground",
                )}
              >
                {c.estado === "llego" ? "Por cobrar" : "Agendada"}
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function Cifra({
  etiqueta,
  valor,
  detalle,
  href,
  tono,
}: {
  etiqueta: string;
  valor: string;
  detalle: string;
  href?: string;
  tono?: "ok" | "apagado";
}) {
  const contenido = (
    <>
      <span className="text-sm text-muted-foreground">{etiqueta}</span>
      <span
        className={cn(
          "cifra text-2xl leading-tight font-semibold",
          tono === "ok" && "text-success",
          tono === "apagado" && "text-muted-foreground",
        )}
      >
        {valor}
      </span>
      <span className="mt-auto text-sm text-muted-foreground">{detalle}</span>
    </>
  );
  const clase = "flex min-h-32 flex-col gap-1 rounded-lg border p-4 text-left";
  return href ? (
    <Link href={href} className={cn(clase, "hover:bg-zinc-50")}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}

function Barras({ filas }: { filas: readonly (readonly [string, number])[] }) {
  const max = Math.max(1, ...filas.map(([, v]) => v));
  return (
    <div>
      {filas.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="grid min-h-9 grid-cols-[96px_1fr_96px] items-center gap-3 text-sm">
          <span>{etiqueta}</span>
          <span className="h-2 overflow-hidden rounded bg-secondary">
            <i className="block h-full rounded bg-zinc-700" style={{ width: `${(valor / max) * 100}%` }} />
          </span>
          <span className="cifra text-right">{formatearCOP(valor)}</span>
        </div>
      ))}
    </div>
  );
}
