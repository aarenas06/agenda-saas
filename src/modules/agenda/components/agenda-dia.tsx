"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { PanelLateral } from "@/components/ui/panel-lateral";
import { Aviso, useAviso } from "@/components/ui/aviso";
import { BotonPrincipal, Metodos, Opcion } from "@/components/ui/opciones";
import { formatearCOP } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  AHORA,
  APERTURA,
  BLOQUEOS,
  CIERRE,
  ITEMS,
  PROFESIONALES,
  citasEjemplo,
  hora,
  horaCorta,
  horarioLibre,
  item,
  type Cita,
  type Metodo,
} from "@/modules/demo/datos";

const PX = 1.6; // píxeles por minuto

const ESTADO_TEXTO = { agendada: "Agendada", llego: "Llegó · por cobrar", pagada: "Pagada" } as const;
const ESTADO_FONDO = { agendada: "bg-secondary", llego: "bg-warning/10", pagada: "bg-success/10" } as const;
const ESTADO_PUNTO = { agendada: "text-muted-foreground", llego: "text-warning", pagada: "text-success" } as const;

type Formulario = {
  cliente: string;
  telefono: string;
  servicio: string | null;
  pro: number | null;
  inicio: number | null;
  sinCita: boolean;
  errores: Partial<Record<"telefono" | "servicio" | "pro" | "inicio", string>>;
};

const FORM_VACIO: Formulario = {
  cliente: "",
  telefono: "",
  servicio: null,
  pro: null,
  inicio: null,
  sinCita: false,
  errores: {},
};

export function AgendaDia({
  slug,
  soloLectura,
  puedeCobrar,
}: {
  slug: string;
  soloLectura: boolean;
  puedeCobrar: boolean;
}) {
  const [citas, setCitas] = useState<Cita[]>(citasEjemplo);
  const [abierta, setAbierta] = useState<number | "nueva" | null>(null);
  const [metodo, setMetodo] = useState<Metodo>("Efectivo");
  const [form, setForm] = useState<Formulario>(FORM_VACIO);
  const [siguienteId, setSiguienteId] = useState(9);
  const aviso = useAviso();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, (AHORA - APERTURA) * PX - 120);
  }, []);

  const cerrar = useCallback(() => setAbierta(null), []);
  const cita = typeof abierta === "number" ? citas.find((c) => c.id === abierta) : undefined;

  function actualizar(id: number, cambios: Partial<Cita>) {
    setCitas((cs) => cs.map((c) => (c.id === id ? { ...c, ...cambios } : c)));
  }

  function guardar() {
    const errores: Formulario["errores"] = {};
    const tel = form.telefono.replace(/\s/g, "");
    if (tel && !/^\d{7,15}$/.test(tel)) errores.telefono = "Escribe solo números, de 7 a 15 dígitos.";
    if (!form.servicio) errores.servicio = "Elige un servicio.";
    if (form.pro == null) errores.pro = "Elige quién atiende.";
    const inicio = form.sinCita ? AHORA : form.inicio;
    if (!form.sinCita && inicio == null && form.servicio && form.pro != null) errores.inicio = "Elige una hora.";
    if (
      form.sinCita &&
      form.servicio &&
      form.pro != null &&
      !horarioLibre(citas, form.pro, AHORA, item(form.servicio).minutos ?? 0)
    ) {
      errores.pro = `${PROFESIONALES[form.pro]} está ocupado ahora. Elige a otro o agenda para más tarde.`;
    }
    if (Object.keys(errores).length) return setForm({ ...form, errores });

    setCitas((cs) => [
      ...cs,
      {
        id: siguienteId,
        pro: form.pro!,
        inicio: inicio!,
        cliente: form.cliente.trim() || "Cliente general",
        telefono: tel,
        servicio: form.servicio!,
        estado: form.sinCita ? "llego" : "agendada",
        sinCita: form.sinCita,
      },
    ]);
    setSiguienteId((n) => n + 1);
    setAbierta(null);
    aviso.mostrar(
      form.sinCita
        ? `Listo. ${PROFESIONALES[form.pro!]} atiende ahora.`
        : `Cita agendada a las ${hora(inicio!)} con ${PROFESIONALES[form.pro!]}.`,
    );
  }

  const minutosForm = form.servicio ? (item(form.servicio).minutos ?? 30) : 30;
  const horasLibres: number[] = [];
  for (let m = Math.ceil(AHORA / 15) * 15; m <= CIERRE - 10 && horasLibres.length < 16; m += 15) {
    if (form.pro == null || horarioLibre(citas, form.pro, m, minutosForm)) horasLibres.push(m);
  }

  const alto = (CIERRE - APERTURA) * PX + 12;
  const marcas: number[] = [];
  for (let m = APERTURA; m <= CIERRE; m += 30) marcas.push(m);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Agenda del día</h1>
          <p className="mt-1 text-sm text-muted-foreground">{citas.length} citas · ejemplo con hora fija 10:40 a. m.</p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          {(["agendada", "llego", "pagada"] as const).map((e) => (
            <span key={e} className="inline-flex items-center gap-1.5">
              <i className={cn("inline-block size-3 rounded-[3px]", ESTADO_FONDO[e])} />
              {e === "agendada" ? "Agendada" : e === "llego" ? "Por cobrar" : "Pagada"}
            </span>
          ))}
        </div>
        <button
          type="button"
          disabled={soloLectura}
          onClick={() => {
            setForm(FORM_VACIO);
            setAbierta("nueva");
          }}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          <Plus className="size-5" aria-hidden="true" />
          Nueva cita
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <div ref={scroller} className="relative max-h-[calc(100dvh-290px)] min-h-80 overflow-auto">
          <div className="min-w-[560px]">
            <div className="sticky top-0 z-[4] grid grid-cols-[64px_repeat(3,minmax(0,1fr))] border-b bg-background">
              <div />
              {PROFESIONALES.map((p, i) => (
                <div key={p} className="flex h-12 items-center gap-2 border-l px-3 font-medium">
                  <span className="grid size-7 place-items-center rounded-full bg-secondary text-xs font-semibold">
                    {p[0]}
                  </span>
                  {p}
                  <small className="text-sm font-normal text-muted-foreground">
                    {citas.filter((c) => c.pro === i).length} citas
                  </small>
                </div>
              ))}
            </div>

            <div className="relative grid grid-cols-[64px_repeat(3,minmax(0,1fr))]" style={{ height: alto }}>
              <div className="relative">
                {marcas
                  .filter((m) => m % 60 === 0)
                  .map((m) => (
                    <span
                      key={m}
                      className="absolute right-2.5 -translate-y-1/2 text-xs text-muted-foreground"
                      style={{ top: (m - APERTURA) * PX }}
                    >
                      {hora(m).replace(":00", "")}
                    </span>
                  ))}
              </div>
              {marcas.map((m) => (
                <div
                  key={m}
                  className={cn(
                    "absolute right-0 left-16 border-t",
                    m % 60 ? "border-dashed border-zinc-100" : "border-border",
                  )}
                  style={{ top: (m - APERTURA) * PX }}
                />
              ))}

              {PROFESIONALES.map((p, i) => (
                <div key={p} className="relative border-l">
                  {citas
                    .filter((c) => c.pro === i)
                    .map((c) => {
                      const min = item(c.servicio).minutos ?? 30;
                      const h = Math.max(min * PX - 2, 22);
                      const chico = h < 44;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setMetodo("Efectivo");
                            setAbierta(c.id);
                          }}
                          title={`${c.cliente} · ${item(c.servicio).nombre} · ${hora(c.inicio)}`}
                          className={cn(
                            "absolute right-1 left-1 z-[2] flex overflow-hidden rounded-lg text-left text-sm leading-tight hover:brightness-[.97]",
                            chico ? "flex-row items-center gap-1.5 px-2.5" : "flex-col px-2.5 py-1.5",
                            ESTADO_FONDO[c.estado],
                            abierta === c.id && "shadow-[inset_0_0_0_2px_var(--foreground)]",
                          )}
                          style={{ top: (c.inicio - APERTURA) * PX, height: h }}
                        >
                          <b className="truncate font-medium">{c.cliente}</b>
                          <span className="truncate text-muted-foreground">
                            {!chico && c.sinCita ? "Sin cita · " : ""}
                            {item(c.servicio).nombre}
                            {!chico ? ` · ${horaCorta(c.inicio)}–${horaCorta(c.inicio + min)}` : ""}
                          </span>
                          {h > 60 ? (
                            <span className={cn("flex items-center gap-1.5 text-xs", ESTADO_PUNTO[c.estado])}>
                              <i className="inline-block size-2 rounded-full bg-current" />
                              {c.estado === "pagada" ? `Pagada · ${c.metodo}` : ESTADO_TEXTO[c.estado]}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  {BLOQUEOS.filter((b) => b.pro === i).map((b) => (
                    <div
                      key={b.inicio}
                      className="absolute right-1 left-1 z-[2] flex items-center rounded-lg bg-[repeating-linear-gradient(135deg,#f4f4f5_0_6px,#fafafa_6px_12px)] px-2.5 text-sm text-muted-foreground"
                      style={{ top: (b.inicio - APERTURA) * PX, height: (b.fin - b.inicio) * PX - 2 }}
                    >
                      {b.texto}
                    </div>
                  ))}
                </div>
              ))}

              <div
                className="pointer-events-none absolute right-0 left-[58px] z-[1] border-t-2 border-foreground"
                style={{ top: (AHORA - APERTURA) * PX }}
              >
                <span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-foreground" />
                <i className="absolute -top-2.5 -left-14 rounded bg-foreground px-1 text-[11px] font-semibold text-background not-italic">
                  {horaCorta(AHORA)}
                </i>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PanelLateral titulo={cita?.cliente ?? ""} abierto={Boolean(cita)} alCerrar={cerrar}>
        {cita ? (
          <DetalleCita
            cita={cita}
            slug={slug}
            metodo={metodo}
            soloLectura={soloLectura}
            puedeCobrar={puedeCobrar}
            alElegirMetodo={setMetodo}
            alLlegar={() => {
              actualizar(cita.id, { estado: "llego" });
              aviso.mostrar(`${cita.cliente.split(" ")[0]} llegó. Queda por cobrar.`);
            }}
            alCobrar={() => {
              actualizar(cita.id, { estado: "pagada", metodo });
              setAbierta(null);
              aviso.mostrar(`Cobrado ${formatearCOP(item(cita.servicio).precio)} · ${metodo}`);
            }}
            alCancelar={() => {
              setCitas((cs) => cs.filter((c) => c.id !== cita.id));
              setAbierta(null);
              aviso.mostrar("Cita cancelada.");
            }}
          />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo="Nueva cita" abierto={abierta === "nueva"} alCerrar={cerrar}>
        <label className="mb-2 block text-sm text-muted-foreground" htmlFor="nc-cliente">
          Cliente
        </label>
        <input
          id="nc-cliente"
          className="h-11 w-full rounded-lg border px-3"
          placeholder="Nombre"
          autoComplete="off"
          value={form.cliente}
          onChange={(e) => setForm({ ...form, cliente: e.target.value })}
        />
        <div className="mt-2">
          <Opcion
            activa={form.cliente === "Cliente general"}
            onClick={() => setForm({ ...form, cliente: form.cliente === "Cliente general" ? "" : "Cliente general" })}
          >
            Cliente general
          </Opcion>
        </div>

        <label className="mt-4 mb-2 block text-sm text-muted-foreground" htmlFor="nc-tel">
          Teléfono <span className="text-sm">(opcional)</span>
        </label>
        <input
          id="nc-tel"
          className="cifra h-11 w-full rounded-lg border px-3 aria-invalid:border-destructive"
          inputMode="numeric"
          placeholder="310 000 0000"
          value={form.telefono}
          aria-invalid={Boolean(form.errores.telefono)}
          aria-describedby={form.errores.telefono ? "nc-tel-error" : undefined}
          onChange={(e) => setForm({ ...form, telefono: e.target.value })}
        />
        <Error id="nc-tel-error" texto={form.errores.telefono} />

        <p className="mt-4 mb-2 text-sm text-muted-foreground">Servicio</p>
        <div className="flex flex-wrap gap-2">
          {ITEMS.filter((i) => i.tipo === "servicio").map((s) => (
            <Opcion
              key={s.id}
              activa={form.servicio === s.id}
              onClick={() => setForm({ ...form, servicio: s.id, inicio: null, errores: {} })}
            >
              {s.nombre}
              <small className="cifra ml-1 text-muted-foreground">{formatearCOP(s.precio)}</small>
            </Opcion>
          ))}
        </div>
        <Error texto={form.errores.servicio} />

        <p className="mt-4 mb-2 text-sm text-muted-foreground">Profesional</p>
        <div className="flex flex-wrap gap-2">
          {PROFESIONALES.map((p, i) => (
            <Opcion
              key={p}
              activa={form.pro === i}
              onClick={() => setForm({ ...form, pro: i, inicio: null, errores: {} })}
            >
              {p}
            </Opcion>
          ))}
        </div>
        <Error texto={form.errores.pro} />

        <button
          type="button"
          role="switch"
          aria-checked={form.sinCita}
          onClick={() => setForm({ ...form, sinCita: !form.sinCita, errores: {} })}
          className="mt-4 flex min-h-11 w-full items-center gap-3 text-left"
        >
          <span
            className={cn(
              "relative h-6 w-10 flex-none rounded-full transition-colors",
              form.sinCita ? "bg-foreground" : "bg-border",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-background transition-[left]",
                form.sinCita ? "left-[18px]" : "left-0.5",
              )}
            />
          </span>
          <span>
            Llegó sin cita <span className="text-sm text-muted-foreground">(se atiende ahora)</span>
          </span>
        </button>

        {!form.sinCita ? (
          <>
            <p className="mt-4 mb-2 text-sm text-muted-foreground">
              Hora{form.pro != null ? ` libre de ${PROFESIONALES[form.pro]}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {horasLibres.length ? (
                horasLibres.map((m) => (
                  <Opcion key={m} activa={form.inicio === m} onClick={() => setForm({ ...form, inicio: m })}>
                    <span className="cifra">{hora(m)}</span>
                  </Opcion>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No quedan horas libres hoy.</p>
              )}
            </div>
            <Error texto={form.errores.inicio} />
          </>
        ) : null}

        <button
          type="button"
          onClick={guardar}
          className="mt-5 h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground hover:bg-primary/90"
        >
          Agendar
        </button>
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}

function DetalleCita({
  cita,
  slug,
  metodo,
  soloLectura,
  puedeCobrar,
  alElegirMetodo,
  alLlegar,
  alCobrar,
  alCancelar,
}: {
  cita: Cita;
  slug: string;
  metodo: Metodo;
  soloLectura: boolean;
  puedeCobrar: boolean;
  alElegirMetodo: (m: Metodo) => void;
  alLlegar: () => void;
  alCobrar: () => void;
  alCancelar: () => void;
}) {
  const s = item(cita.servicio);
  const fin = cita.inicio + (s.minutos ?? 0);
  return (
    <>
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
        <Dato t="Servicio" v={s.nombre} />
        <Dato t="Hora" v={`${hora(cita.inicio)} – ${hora(fin)}`} cifra />
        <Dato t="Profesional" v={PROFESIONALES[cita.pro]} />
        {cita.telefono ? (
          <Dato t="Teléfono" v={cita.telefono.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3")} cifra />
        ) : null}
        {cita.sinCita ? <Dato t="Origen" v="Llegó sin cita" /> : null}
        <Dato t="Valor" v={formatearCOP(s.precio)} cifra fuerte />
        <dt className="self-center text-sm text-muted-foreground">Estado</dt>
        <dd className="text-right">
          <span
            className={cn("rounded-full px-2 py-0.5 text-xs", ESTADO_FONDO[cita.estado], ESTADO_PUNTO[cita.estado])}
          >
            {ESTADO_TEXTO[cita.estado]}
          </span>
        </dd>
      </dl>

      <div className="mt-5 flex flex-col gap-2">
        {cita.estado === "agendada" ? (
          <>
            <BotonPrincipal disabled={soloLectura} onClick={alLlegar}>
              <Check className="size-5" aria-hidden="true" />
              Marcar llegó
            </BotonPrincipal>
            <button
              type="button"
              disabled={soloLectura}
              onClick={alCancelar}
              className="h-10 text-sm text-destructive disabled:opacity-50"
            >
              Cancelar cita
            </button>
          </>
        ) : null}

        {cita.estado === "llego" && puedeCobrar ? (
          <>
            <p className="text-sm text-muted-foreground">Método de pago</p>
            <Metodos actual={metodo} disabled={soloLectura} alElegir={alElegirMetodo} />
            <BotonPrincipal disabled={soloLectura} onClick={alCobrar}>
              Cobrar {formatearCOP(s.precio)}
            </BotonPrincipal>
            <Link
              href={`/panel/${slug}/caja`}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200"
            >
              Agregar productos y cobrar en Caja
            </Link>
          </>
        ) : null}
        {cita.estado === "llego" && !puedeCobrar ? (
          <p className="text-sm text-muted-foreground">Queda por cobrar en Caja.</p>
        ) : null}

        {cita.estado === "pagada" ? (
          <p className="flex items-center gap-1.5 text-success">
            <Check className="size-[18px]" aria-hidden="true" />
            Pagada con {cita.metodo}
          </p>
        ) : null}
      </div>
    </>
  );
}

function Dato({ t, v, cifra, fuerte }: { t: string; v: string; cifra?: boolean; fuerte?: boolean }) {
  return (
    <>
      <dt className="self-center text-sm text-muted-foreground">{t}</dt>
      <dd className={cn("text-right", cifra && "cifra", fuerte && "font-semibold")}>{v}</dd>
    </>
  );
}

function Error({ texto, id }: { texto?: string; id?: string }) {
  return texto ? (
    <p id={id} className="mt-1.5 text-sm text-destructive">
      {texto}
    </p>
  ) : null;
}
