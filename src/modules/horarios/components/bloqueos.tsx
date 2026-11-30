"use client";

import { useActionState, useState } from "react";

import { Campo, Selector } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import type { AccionFormulario } from "@/lib/formularios";
import { HORAS, ZONA_HORARIA, horaLegible } from "@/lib/horario";
import type { BloqueoVista } from "../queries";
import { MOTIVOS_BLOQUEO, type CampoBloqueo } from "../schema";

const fechaCorta = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA_HORARIA, weekday: "short", day: "numeric", month: "short" });
const horaCorta = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA_HORARIA, hour: "numeric", minute: "2-digit" });
const hora24 = new Intl.DateTimeFormat("en-GB", { timeZone: ZONA_HORARIA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "mié 24 dic, todo el día", "26 dic – 1 ene" o "jue 4 dic, 2:00 p. m. – 4:00 p. m." */
function textoBloqueo(b: BloqueoVista) {
  const inicio = new Date(b.inicio);
  const fin = new Date(b.fin);
  const diaCompleto = hora24.format(inicio) === "00:00" && hora24.format(fin) === "00:00";
  if (diaCompleto) {
    const ultimo = new Date(fin.getTime() - 1);
    return fechaCorta.format(inicio) === fechaCorta.format(ultimo)
      ? `${fechaCorta.format(inicio)}, todo el día`
      : `${fechaCorta.format(inicio)} – ${fechaCorta.format(ultimo)}`;
  }
  return `${fechaCorta.format(inicio)}, ${horaCorta.format(inicio)} – ${horaCorta.format(fin)}`;
}

/** Lista de bloqueos de hoy en adelante, con botón para quitar cada uno. */
export function ListaBloqueos({
  bloqueos,
  anular,
  soloLectura,
  alTerminar,
}: {
  bloqueos: BloqueoVista[];
  anular: AccionFormulario;
  soloLectura: boolean;
  alTerminar: (mensaje?: string) => void;
}) {
  if (!bloqueos.length) {
    return <p className="text-sm text-muted-foreground">No tiene días libres ni bloqueos próximos.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {bloqueos.map((b) => (
        <li key={b.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
          <span className="min-w-0 flex-1">
            <b className="block font-medium">{MOTIVOS_BLOQUEO[b.motivo]}</b>
            <span className="block text-sm text-muted-foreground">
              {textoBloqueo(b)}
              {b.nota ? ` · ${b.nota}` : ""}
            </span>
          </span>
          {soloLectura ? null : <BotonAnular id={b.id} accion={anular} alTerminar={alTerminar} />}
        </li>
      ))}
    </ul>
  );
}

function BotonAnular({
  id,
  accion,
  alTerminar,
}: {
  id: string;
  accion: AccionFormulario;
  alTerminar: (mensaje?: string) => void;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  return (
    <form action={enviar}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={enviando}
        title={estado.error}
        className="h-10 rounded-lg px-3 text-sm text-destructive hover:bg-destructive/5 disabled:opacity-50"
      >
        {enviando ? "Quitando…" : "Quitar"}
      </button>
    </form>
  );
}

/** Nuevo bloqueo: todo el día (una o varias fechas) o unas horas de un día. */
export function FormularioBloqueo({
  profesionalId,
  accion,
  alTerminar,
}: {
  profesionalId: string;
  accion: AccionFormulario<CampoBloqueo>;
  alTerminar: (mensaje?: string) => void;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const v = estado.valores;
  const e = estado.campos ?? {};
  const [todoElDia, setTodoElDia] = useState(v ? v.todo_el_dia === "si" : true);
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date());

  return (
    <form action={enviar} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="profesional_id" value={profesionalId} />
      <Campo nombre="motivo" etiqueta="Motivo" error={e.motivo}>
        {(control) => (
          <Selector {...control} defaultValue={v?.motivo ?? "dia_libre"} key={v?.motivo ?? "dia_libre"}>
            {Object.entries(MOTIVOS_BLOQUEO).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Selector>
        )}
      </Campo>

      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          name="todo_el_dia"
          value="si"
          checked={todoElDia}
          onChange={(ev) => setTodoElDia(ev.target.checked)}
          className="size-5 accent-primary"
        />
        <span>Todo el día</span>
      </label>

      <div className="grid grid-cols-2 gap-4">
        <Campo
          nombre="desde"
          etiqueta={todoElDia ? "Desde" : "Día"}
          type="date"
          min={hoy}
          defaultValue={v?.desde ?? hoy}
          error={e.desde}
        />
        {todoElDia ? (
          <Campo
            nombre="hasta"
            etiqueta="Hasta (inclusive)"
            type="date"
            min={hoy}
            defaultValue={v?.hasta ?? ""}
            error={e.hasta}
            ayuda="Vacío = un solo día"
          />
        ) : null}
      </div>

      {todoElDia ? null : (
        <div className="grid grid-cols-2 gap-4">
          {(
            [
              ["hora_inicio", "De", "14:00"],
              ["hora_fin", "A", "16:00"],
            ] as const
          ).map(([nombre, etiqueta, porDefecto]) => (
            <Campo key={nombre} nombre={nombre} etiqueta={etiqueta} error={e[nombre]}>
              {(control) => (
                <Selector {...control} defaultValue={v?.[nombre] || porDefecto} key={v?.[nombre] ?? porDefecto}>
                  {HORAS.slice(0, -1).map((h) => (
                    <option key={h} value={h}>
                      {horaLegible(h)}
                    </option>
                  ))}
                </Selector>
              )}
            </Campo>
          ))}
        </div>
      )}

      <Campo
        nombre="nota"
        etiqueta="Nota (opcional)"
        maxLength={200}
        defaultValue={v?.nota ?? ""}
        error={e.nota}
        ayuda="La ve el equipo de recepción. No escribas datos de salud ni personales: basta con el motivo."
      />

      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : "Bloquear"}
      </BotonPrincipal>
    </form>
  );
}
