"use client";

import { useActionState, useState } from "react";

import { ErrorFormulario } from "@/components/ui/formulario";
import { formatearCOP } from "@/lib/formato";
import type { AccionFormulario, EstadoFormulario } from "@/lib/formularios";
import { deMinutos, horaLegible } from "@/lib/horario";
import { cn } from "@/lib/utils";
import type { CitaVista } from "../queries";
import { ACCIONES_ESTADO, TEXTO_ESTADO } from "../schema";

/** Detalle de una cita y los botones para cambiar su estado. */
export function DetalleCita({
  cita,
  profesional,
  accion,
  puedeGestionar,
  alTerminar,
}: {
  cita: CitaVista;
  profesional: string;
  accion: AccionFormulario<"motivo">;
  puedeGestionar: boolean;
  alTerminar: (mensaje?: string) => void;
}) {
  const [cancelando, setCancelando] = useState(false);
  const acciones = (Object.entries(ACCIONES_ESTADO) as [keyof typeof ACCIONES_ESTADO, (typeof ACCIONES_ESTADO)[keyof typeof ACCIONES_ESTADO]][])
    .filter(([, a]) => (a.desde as readonly string[]).includes(cita.estado));

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-base">
        <Dato t="Hora" v={`${horaLegible(deMinutos(cita.inicio))} – ${horaLegible(deMinutos(cita.fin))}`} />
        <Dato t="Servicio" v={cita.servicio} />
        <Dato t="Atiende" v={profesional} />
        <Dato t="Precio" v={formatearCOP(cita.precio)} cifra />
        {cita.cliente?.celular ? <Dato t="Celular" v={cita.cliente.celular.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3")} cifra /> : null}
        <Dato t="Estado" v={TEXTO_ESTADO[cita.estado] + (cita.sinCita ? " · llegó sin cita" : "")} />
        {cita.nota ? <Dato t="Nota" v={cita.nota} /> : null}
        {cita.motivoCancelacion ? <Dato t="Motivo" v={cita.motivoCancelacion} /> : null}
      </dl>

      {puedeGestionar && acciones.length ? (
        cancelando ? (
          <FormularioEstado
            cita={cita}
            estado="cancelada"
            texto="Cancelar cita"
            accion={accion}
            alTerminar={alTerminar}
            conMotivo
            alVolver={() => setCancelando(false)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {acciones.map(([estado, a]) =>
              estado === "cancelada" ? (
                <button
                  key={estado}
                  type="button"
                  onClick={() => setCancelando(true)}
                  className="h-11 rounded-lg px-4 font-medium text-destructive hover:bg-destructive/5"
                >
                  {a.texto}
                </button>
              ) : (
                <FormularioEstado
                  key={estado}
                  cita={cita}
                  estado={estado}
                  texto={a.texto}
                  accion={accion}
                  alTerminar={alTerminar}
                  principal={estado === "en_curso" || estado === "atendida"}
                />
              ),
            )}
          </div>
        )
      ) : null}
      <p className="text-sm text-muted-foreground">El cobro de la cita llega con la Caja.</p>
    </div>
  );
}

function FormularioEstado({
  cita,
  estado,
  texto,
  accion,
  alTerminar,
  principal,
  conMotivo,
  alVolver,
}: {
  cita: CitaVista;
  estado: keyof typeof ACCIONES_ESTADO;
  texto: string;
  accion: AccionFormulario<"motivo">;
  alTerminar: (mensaje?: string) => void;
  principal?: boolean;
  conMotivo?: boolean;
  alVolver?: () => void;
}) {
  // El aviso se da apenas responde el servidor: al cambiar el estado este botón puede desaparecer
  // antes de que un efecto alcance a avisar.
  const [resultado, enviar, enviando] = useActionState<EstadoFormulario<"motivo">, FormData>(async (previo, datos) => {
    const r = await accion(previo, datos);
    if (r.ok) alTerminar(r.mensaje);
    return r;
  }, {});

  return (
    <form action={enviar} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={cita.id} />
      <input type="hidden" name="estado" value={estado} />
      {conMotivo ? (
        <>
          <label htmlFor="motivo-cancelacion" className="text-sm font-medium">
            ¿Por qué se cancela?
          </label>
          <input
            id="motivo-cancelacion"
            name="motivo"
            maxLength={200}
            defaultValue={resultado.valores?.motivo ?? ""}
            placeholder="El cliente avisó que no puede"
            aria-invalid={Boolean(resultado.campos?.motivo)}
            className="h-11 rounded-lg border border-input px-3 aria-invalid:border-destructive"
            autoFocus
          />
          {resultado.campos?.motivo ? <p className="text-sm text-destructive">{resultado.campos.motivo}</p> : null}
        </>
      ) : null}
      <ErrorFormulario texto={resultado.error} />
      <button
        type="submit"
        disabled={enviando}
        className={cn(
          "h-11 rounded-lg px-4 font-medium disabled:opacity-50",
          conMotivo
            ? "bg-destructive text-white hover:bg-destructive/90"
            : principal
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-secondary hover:bg-zinc-200",
        )}
      >
        {enviando ? "Guardando…" : texto}
      </button>
      {alVolver ? (
        <button type="button" onClick={alVolver} className="h-10 text-sm text-muted-foreground">
          Volver
        </button>
      ) : null}
    </form>
  );
}

function Dato({ t, v, cifra }: { t: string; v: string; cifra?: boolean }) {
  return (
    <>
      <dt className="text-muted-foreground">{t}</dt>
      <dd className={cn("font-medium", cifra && "cifra")}>{v}</dd>
    </>
  );
}
