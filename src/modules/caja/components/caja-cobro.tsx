"use client";

import { Check, Lock, Trash2, User } from "lucide-react";
import { useCallback, useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { BotonPrincipal, Metodos, Opcion } from "@/components/ui/opciones";
import { PanelLateral } from "@/components/ui/panel-lateral";
import { formatearCOP } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  CAJA_EJEMPLO,
  CLIENTES,
  ITEMS,
  PROFESIONALES,
  citasEjemplo,
  cobrosEjemplo,
  existenciasDe,
  hora,
  item,
  totalVentas,
  ventasPorMetodo,
  type Cobro,
  type Item,
  type Metodo,
} from "@/modules/demo/datos";

type Linea = { id: string; cantidad: number };
type Ticket = {
  cliente: string;
  pro: number | null;
  lineas: Linea[];
  metodo: Metodo;
  recibe: number | null;
  desdeCita: number | null;
  error: string | null;
};
type Hecho = { total: number; metodo: Metodo; cliente: string; cambio: number };

const TICKET_VACIO: Ticket = {
  cliente: "Cliente general",
  pro: null,
  lineas: [],
  metodo: "Efectivo",
  recibe: null,
  desdeCita: null,
  error: null,
};

const soloDigitos = (s: string) => Number(s.replace(/\D/g, "") || 0);

export function CajaCobro({ soloLectura }: { soloLectura: boolean }) {
  const [caja, setCaja] = useState(CAJA_EJEMPLO);
  const [cobros, setCobros] = useState<Cobro[]>(cobrosEjemplo);
  const [citas, setCitas] = useState(citasEjemplo);
  const [ticket, setTicket] = useState<Ticket>(TICKET_VACIO);
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [panel, setPanel] = useState<"clientes" | "cierre" | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [contado, setContado] = useState("");
  const [errorCierre, setErrorCierre] = useState<string | null>(null);
  const [base, setBase] = useState("$ 50.000");
  const aviso = useAviso();
  const cerrarPanel = useCallback(() => setPanel(null), []);

  const total = ticket.lineas.reduce((a, l) => a + item(l.id).precio * l.cantidad, 0);
  const unidades = ticket.lineas.reduce((a, l) => a + l.cantidad, 0);
  const porCobrar = citas.filter((c) => c.estado === "llego");
  const efectivo = ventasPorMetodo(cobros)[0][1];
  const esperado = caja.base + efectivo;

  function agregar(id: string) {
    setHecho(null);
    setTicket((t) => {
      const existe = t.lineas.find((l) => l.id === id);
      const lineas = existe
        ? t.lineas.map((l) => (l.id === id ? { ...l, cantidad: l.cantidad + 1 } : l))
        : [...t.lineas, { id, cantidad: 1 }];
      return { ...t, lineas, recibe: null };
    });
  }

  function quitar(id: string) {
    setTicket((t) => ({
      ...t,
      recibe: null,
      lineas: t.lineas.map((l) => (l.id === id ? { ...l, cantidad: l.cantidad - 1 } : l)).filter((l) => l.cantidad > 0),
    }));
  }

  function cobrar() {
    if (ticket.lineas.some((l) => item(l.id).tipo === "servicio") && ticket.pro == null) {
      return setTicket({ ...ticket, error: "Elige quién atendió. Así se le suma su comisión." });
    }
    setCobros((cs) => [
      ...cs,
      {
        metodo: ticket.metodo,
        pro: ticket.pro,
        cliente: ticket.cliente,
        lineas: ticket.lineas.map((l) => [l.id, l.cantidad]),
      },
    ]);
    if (ticket.desdeCita) {
      setCitas((cs) =>
        cs.map((c) => (c.id === ticket.desdeCita ? { ...c, estado: "pagada", metodo: ticket.metodo } : c)),
      );
    }
    setHecho({
      total,
      metodo: ticket.metodo,
      cliente: ticket.cliente,
      cambio: ticket.metodo === "Efectivo" && ticket.recibe && ticket.recibe > total ? ticket.recibe - total : 0,
    });
    setTicket(TICKET_VACIO);
  }

  function cerrarCaja() {
    if (!contado.replace(/\D/g, "")) return setErrorCierre("Escribe cuánto efectivo contaste en el cajón.");
    setCaja({ ...caja, abierta: false });
    setPanel(null);
    setTicket(TICKET_VACIO);
    setHecho(null);
    aviso.mostrar("Caja cerrada. El resumen queda guardado.");
  }

  if (!caja.abierta) {
    return (
      <>
        <div className="mb-6">
          <h1 className="text-2xl leading-tight font-semibold">Caja</h1>
          <p className="mt-1 text-sm text-muted-foreground">Cerrada</p>
        </div>
        <div className="flex flex-col items-center gap-3 rounded-lg border px-6 py-16 text-center">
          <Lock className="size-8" aria-hidden="true" />
          <p>La caja está cerrada.</p>
          <p className="text-sm text-muted-foreground">
            Ábrela con el efectivo que hay en el cajón para empezar a cobrar.
          </p>
          <label htmlFor="base" className="mt-2 text-sm text-muted-foreground">
            Base en efectivo
          </label>
          <input
            id="base"
            inputMode="numeric"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            className="cifra h-11 w-full max-w-56 rounded-lg border px-3 text-center"
          />
          <button
            type="button"
            disabled={soloLectura}
            onClick={() => {
              const b = soloDigitos(base);
              setCaja({ abierta: true, desde: hora(10 * 60 + 40), base: b });
              aviso.mostrar(`Caja abierta con base de ${formatearCOP(b)}.`);
            }}
            className="h-11 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
          >
            Abrir caja
          </button>
        </div>
        <Aviso {...aviso} />
      </>
    );
  }

  const billetes = [total, 50000, 100000].filter((v, i, a) => v >= total && a.indexOf(v) === i);
  const listaClientes = CLIENTES.filter(
    (c) => !busqueda.trim() || c.toLowerCase().includes(busqueda.trim().toLowerCase()),
  );

  const tarjeta = (i: Item) => {
    const linea = ticket.lineas.find((l) => l.id === i.id);
    const quedan = i.tipo === "producto" ? existenciasDe(i.id, cobros) : null;
    const lleno = quedan != null && ((linea && linea.cantidad >= quedan) || quedan <= 0);
    return (
      <button
        key={i.id}
        type="button"
        disabled={soloLectura || lleno}
        onClick={() => agregar(i.id)}
        className="relative flex min-h-21 flex-col justify-center gap-0.5 rounded-lg bg-secondary px-3.5 py-3 text-left hover:bg-zinc-200 disabled:opacity-50"
      >
        {linea ? (
          <span className="absolute top-2 right-2 grid h-6 min-w-6 place-items-center rounded-full bg-foreground px-1.5 text-xs font-semibold text-background">
            {linea.cantidad}
          </span>
        ) : null}
        <b className="font-medium">{i.nombre}</b>
        <span className="cifra text-sm text-muted-foreground">
          {formatearCOP(i.precio)}
          {i.minutos ? ` · ${i.minutos} min` : ""}
          {quedan != null ? ` · quedan ${quedan}` : ""}
        </span>
      </button>
    );
  };

  return (
    <div className="grid gap-0 rounded-lg border lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Catálogo */}
      <div className="p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <h1 className="text-2xl leading-tight font-semibold">Cobrar</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-success">
                <i className="inline-block size-2 rounded-full bg-current" /> Caja abierta
              </span>
              desde {caja.desde}
            </p>
          </div>
          <button
            type="button"
            disabled={soloLectura}
            onClick={() => {
              setContado("");
              setErrorCierre(null);
              setPanel("cierre");
            }}
            className="h-11 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
          >
            Cerrar caja
          </button>
        </div>

        {porCobrar.length ? (
          <>
            <h3 className="mb-2 text-sm text-muted-foreground">Por cobrar ahora (de la agenda)</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
              {porCobrar.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={soloLectura}
                  onClick={() => {
                    setHecho(null);
                    setTicket({
                      ...TICKET_VACIO,
                      cliente: c.cliente,
                      pro: c.pro,
                      lineas: [{ id: c.servicio, cantidad: 1 }],
                      desdeCita: c.id,
                    });
                  }}
                  className="flex min-h-18 flex-col gap-0.5 rounded-lg bg-warning/10 px-3.5 py-2.5 text-left disabled:opacity-50"
                >
                  <b className="font-medium">{c.cliente}</b>
                  <span className="text-sm text-muted-foreground">
                    {item(c.servicio).nombre} · {PROFESIONALES[c.pro]}
                    {c.sinCita ? " · sin cita" : ""}
                  </span>
                  <span className="cifra text-sm text-warning">{formatearCOP(item(c.servicio).precio)}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        <h3 className="mt-6 mb-2 text-sm text-muted-foreground">Servicios</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2">
          {ITEMS.filter((i) => i.tipo === "servicio").map(tarjeta)}
        </div>
        <h3 className="mt-6 mb-2 text-sm text-muted-foreground">Productos</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2">
          {ITEMS.filter((i) => i.tipo === "producto").map(tarjeta)}
        </div>
      </div>

      {/* Cobro actual */}
      <div className="flex flex-col border-t lg:border-t-0 lg:border-l">
        {hecho ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="mb-2 grid size-14 place-items-center rounded-full bg-success/10 text-success">
              <Check className="size-7" aria-hidden="true" />
            </span>
            <p className="cifra text-2xl font-semibold">Cobrado {formatearCOP(hecho.total)}</p>
            <p className="text-muted-foreground">
              {hecho.metodo} · {hecho.cliente}
            </p>
            {hecho.cambio ? (
              <p className="mt-2">
                Cambio: <b className="cifra">{formatearCOP(hecho.cambio)}</b>
              </p>
            ) : null}
            <BotonPrincipal className="mt-5 h-13" onClick={() => setHecho(null)}>
              Nuevo cobro
            </BotonPrincipal>
          </div>
        ) : (
          <>
            <div className="flex-1 p-4 pb-2 md:p-6 md:pb-2">
              <h2 className="mb-3 text-base font-medium">Cobro actual</h2>
              <button
                type="button"
                disabled={soloLectura}
                onClick={() => {
                  setBusqueda("");
                  setPanel("clientes");
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 text-left hover:bg-secondary"
              >
                <User className="size-[18px]" aria-hidden="true" />
                <span className="flex-1">{ticket.cliente}</span>
                <span className="text-sm text-muted-foreground">Cambiar</span>
              </button>

              <p className="mt-4 mb-2 text-sm text-muted-foreground">Atendió</p>
              <div className="flex flex-wrap gap-2">
                {PROFESIONALES.map((p, i) => (
                  <Opcion
                    key={p}
                    activa={ticket.pro === i}
                    disabled={soloLectura}
                    onClick={() => setTicket({ ...ticket, pro: i, error: null })}
                  >
                    {p}
                  </Opcion>
                ))}
              </div>
              {ticket.error ? <p className="mt-1.5 text-sm text-destructive">{ticket.error}</p> : null}

              <p className="mt-4 mb-2 text-sm text-muted-foreground">Detalle</p>
              {unidades ? (
                ticket.lineas.map((l) => {
                  const i = item(l.id);
                  const quedan = i.tipo === "producto" ? existenciasDe(i.id, cobros) : null;
                  return (
                    <div key={l.id} className="flex min-h-14 items-center gap-2 border-b">
                      <span className="flex-1">
                        <b className="block font-medium">{i.nombre}</b>
                        <span className="cifra text-sm text-muted-foreground">
                          {formatearCOP(i.precio)}
                          {l.cantidad > 1 ? " c/u" : ""}
                        </span>
                      </span>
                      <span className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => quitar(l.id)}
                          aria-label="Quitar uno"
                          className="grid size-8 place-items-center rounded-lg bg-secondary hover:bg-zinc-200"
                        >
                          {l.cantidad === 1 ? <Trash2 className="size-4" aria-hidden="true" /> : "−"}
                        </button>
                        <span className="cifra w-6 text-center">{l.cantidad}</span>
                        <button
                          type="button"
                          onClick={() => agregar(l.id)}
                          aria-label="Agregar uno"
                          disabled={quedan != null && l.cantidad >= quedan}
                          className="grid size-8 place-items-center rounded-lg bg-secondary hover:bg-zinc-200 disabled:opacity-50"
                        >
                          +
                        </button>
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Toca un servicio o producto para agregarlo.
                </p>
              )}

              {ticket.metodo === "Efectivo" && unidades ? (
                <>
                  <p className="mt-4 mb-2 text-sm text-muted-foreground">Paga con</p>
                  <div className="flex flex-wrap gap-2">
                    {billetes.map((v) => (
                      <Opcion key={v} activa={ticket.recibe === v} onClick={() => setTicket({ ...ticket, recibe: v })}>
                        <span className="cifra">{v === total ? "Exacto" : formatearCOP(v)}</span>
                      </Opcion>
                    ))}
                  </div>
                  {ticket.recibe && ticket.recibe > total ? (
                    <div className="mt-2 flex min-h-9 items-center justify-between">
                      <span className="text-muted-foreground">Cambio</span>
                      <b className="cifra">{formatearCOP(ticket.recibe - total)}</b>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>

            <div className="border-t p-4 pt-4 md:px-6 md:pb-6">
              <div className="mb-3 flex items-baseline justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="cifra text-2xl font-semibold">{formatearCOP(total)}</span>
              </div>
              <div className="mb-3">
                <Metodos
                  actual={ticket.metodo}
                  disabled={soloLectura}
                  alElegir={(m) => setTicket({ ...ticket, metodo: m, recibe: null })}
                />
              </div>
              <BotonPrincipal className="h-13" disabled={soloLectura || !unidades} onClick={cobrar}>
                {unidades ? `Cobrar ${formatearCOP(total)}` : "Cobrar"}
              </BotonPrincipal>
            </div>
          </>
        )}
      </div>

      <PanelLateral titulo="Cliente" abierto={panel === "clientes"} alCerrar={cerrarPanel}>
        <input
          className="h-11 w-full rounded-lg border px-3"
          placeholder="Buscar por nombre o teléfono"
          autoComplete="off"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar cliente"
        />
        <div className="mt-2">
          {["Cliente general", ...listaClientes].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setTicket({ ...ticket, cliente: c });
                setPanel(null);
              }}
              className="flex min-h-13 w-full items-center gap-3 border-t text-left first:border-t-0"
            >
              <span className="flex-1">
                <b className="font-medium">{c}</b>
                {c === "Cliente general" ? (
                  <span className="ml-1.5 text-sm text-muted-foreground">Venta sin cliente</span>
                ) : null}
              </span>
              {ticket.cliente === c ? <Check className="size-[18px]" aria-hidden="true" /> : null}
            </button>
          ))}
          {listaClientes.length ? null : (
            <p className="py-8 text-center text-sm text-muted-foreground">No hay clientes con “{busqueda}”.</p>
          )}
        </div>
      </PanelLateral>

      <PanelLateral titulo="Cerrar caja" abierto={panel === "cierre"} alCerrar={cerrarPanel}>
        {ventasPorMetodo(cobros)
          .filter(([, v]) => v)
          .map(([m, v]) => (
            <Fila key={m} izq={m} der={formatearCOP(v)} />
          ))}
        <div className="mt-2 flex min-h-9 items-center justify-between border-t pt-2 font-semibold">
          <span>Ventas de hoy</span>
          <span className="cifra">{formatearCOP(totalVentas(cobros))}</span>
        </div>
        <Fila izq="Base al abrir" der={formatearCOP(caja.base)} />
        <div className="flex min-h-9 items-center justify-between">
          <span>Efectivo que debe haber</span>
          <b className="cifra">{formatearCOP(esperado)}</b>
        </div>
        <label htmlFor="contado" className="mt-4 mb-2 block text-sm text-muted-foreground">
          Efectivo contado
        </label>
        <input
          id="contado"
          inputMode="numeric"
          placeholder="$ 0"
          value={contado}
          aria-invalid={Boolean(errorCierre)}
          aria-describedby={errorCierre ? "contado-error" : "contado-dif"}
          onChange={(e) => {
            setContado(e.target.value);
            setErrorCierre(null);
          }}
          className="cifra h-11 w-full rounded-lg border px-3 aria-invalid:border-destructive"
        />
        {errorCierre ? (
          <p id="contado-error" className="mt-1.5 text-sm text-destructive">
            {errorCierre}
          </p>
        ) : null}
        <Diferencia id="contado-dif" contado={contado} esperado={esperado} />
        <BotonPrincipal className="mt-5" onClick={cerrarCaja}>
          Cerrar caja
        </BotonPrincipal>
      </PanelLateral>

      <Aviso {...aviso} />
    </div>
  );
}

function Fila({ izq, der }: { izq: string; der: string }) {
  return (
    <div className="flex min-h-9 items-center justify-between">
      <span className="text-muted-foreground">{izq}</span>
      <span className="cifra">{der}</span>
    </div>
  );
}

function Diferencia({ contado, esperado, id }: { contado: string; esperado: number; id: string }) {
  if (!contado.replace(/\D/g, "")) return <p id={id} />;
  const d = soloDigitos(contado) - esperado;
  return (
    <p id={id} className={cn("mt-2 text-sm", d === 0 ? "text-success" : "text-warning")}>
      {d === 0 ? "Cuadra exacto." : d > 0 ? `Sobran ${formatearCOP(d)}.` : `Faltan ${formatearCOP(-d)}.`}
    </p>
  );
}
