"use client";

import { useActionState, useState } from "react";

import { ErrorFormulario, enviarSinReiniciar, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal, Opcion } from "@/components/ui/opciones";
import { formatearCOP } from "@/lib/formato";
import type { AccionFormulario } from "@/lib/formularios";
import { deMinutos, horaLegible } from "@/lib/horario";
import { cn } from "@/lib/utils";
import type { CampoCliente } from "@/modules/clientes/schema";
import { cabe, horasLibres, type Intervalo } from "../disponibilidad";
import type { CitaVista, ProfesionalDia, ServicioAgenda } from "../queries";
import type { CampoCita } from "../schema";
import { SelectorCliente, type ClienteElegido } from "./selector-cliente";
import type { ResultadoBusqueda } from "@/modules/clientes/actions";

/** Lo que ocupa a un profesional ese día: sus citas activas y sus bloqueos. */
function ocupadosDe(profesional: ProfesionalDia, citas: CitaVista[]): Intervalo[] {
  return [
    ...citas
      .filter((c) => c.profesionalId === profesional.id && !["cancelada", "no_llego"].includes(c.estado))
      .map((c) => [c.inicio, c.fin] as Intervalo),
    ...profesional.bloqueos.map((b) => [b.inicio, b.fin] as Intervalo),
  ];
}

export function FormularioCita({
  dia,
  esHoy,
  ahora,
  profesionales,
  servicios,
  citas,
  inicial,
  accion,
  alTerminar,
  cliente,
}: {
  dia: string;
  esHoy: boolean;
  ahora: number;
  profesionales: ProfesionalDia[];
  servicios: ServicioAgenda[];
  citas: CitaVista[];
  /** Al tocar un hueco de la grilla: profesional y hora ya elegidos. */
  inicial?: { profesionalId: string; minuto: number };
  accion: AccionFormulario<CampoCita>;
  alTerminar: (mensaje?: string) => void;
  cliente: {
    buscar: (previo: ResultadoBusqueda | null, formData: FormData) => Promise<ResultadoBusqueda | null>;
    crear: AccionFormulario<CampoCliente> | null;
    textoAutorizacion: string | null;
  };
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const [elegido, setElegido] = useState<ClienteElegido>(null);
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [profesionalId, setProfesionalId] = useState<string | null>(inicial?.profesionalId ?? null);
  const [minuto, setMinuto] = useState<number | null>(inicial?.minuto ?? null);
  const [sinCita, setSinCita] = useState(false);

  const servicio = servicios.find((s) => s.id === servicioId);
  const profesional = profesionales.find((p) => p.id === profesionalId);
  const disponibles = servicio ? profesionales.filter((p) => p.id in servicio.quienes) : profesionales;
  const libres =
    servicio && profesional
      ? horasLibres({
          tramos: profesional.tramos,
          ocupados: ocupadosDe(profesional, citas),
          duracion: servicio.duracionMin,
          desde: esHoy ? ahora : 0,
        })
      : [];
  const ocupadoAhora =
    sinCita && servicio && profesional
      ? !cabe(Math.floor(ahora / 5) * 5, servicio.duracionMin, profesional.tramos, ocupadosDe(profesional, citas))
      : false;
  const e = estado.campos ?? {};

  return (
    <div className="flex flex-col gap-5">
      <SelectorCliente
        elegido={elegido}
        alElegir={setElegido}
        buscar={cliente.buscar}
        crearCliente={cliente.crear}
        textoAutorizacion={cliente.textoAutorizacion}
        profesionales={profesionales.map((p) => ({ id: p.id, nombre: p.nombre }))}
      />

      <form onSubmit={enviarSinReiniciar(enviar)} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="dia" value={dia} />
        <input type="hidden" name="cliente_id" value={elegido?.id ?? ""} />
        <input type="hidden" name="servicio_id" value={servicioId ?? ""} />
        <input type="hidden" name="profesional_id" value={profesionalId ?? ""} />
        <input type="hidden" name="hora" value={minuto != null ? deMinutos(minuto) : ""} />
        {sinCita ? <input type="hidden" name="sin_cita" value="si" /> : null}

        <Grupo titulo="Servicio" error={e.servicio_id}>
          {servicios.map((s) => (
            <Opcion
              key={s.id}
              activa={servicioId === s.id}
              onClick={() => {
                setServicioId(s.id);
                if (profesionalId && !(profesionalId in s.quienes)) setProfesionalId(null);
                setMinuto(inicial?.minuto ?? null);
              }}
            >
              {s.nombre}
              <small className="cifra ml-1 text-muted-foreground">{formatearCOP(s.precio)}</small>
            </Opcion>
          ))}
        </Grupo>

        <Grupo titulo="Quién atiende" error={e.profesional_id}>
          {disponibles.map((p) => (
            <Opcion
              key={p.id}
              activa={profesionalId === p.id}
              onClick={() => {
                setProfesionalId(p.id);
                setMinuto(null);
              }}
            >
              {p.nombre}
              {servicio && servicio.quienes[p.id] !== servicio.precio ? (
                <small className="cifra ml-1 text-muted-foreground">{formatearCOP(servicio.quienes[p.id])}</small>
              ) : null}
            </Opcion>
          ))}
          {servicio && !disponibles.length ? (
            <p className="text-sm text-muted-foreground">Nadie hace este servicio. Asígnalo en Servicios.</p>
          ) : null}
        </Grupo>

        {esHoy ? (
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={sinCita}
              onChange={(ev) => setSinCita(ev.target.checked)}
              className="size-5 accent-primary"
            />
            <span>
              Llegó sin cita <span className="text-sm text-muted-foreground">(se atiende ahora)</span>
            </span>
          </label>
        ) : null}

        {sinCita ? (
          ocupadoAhora ? (
            <p className="text-sm text-warning">
              {profesional?.nombre} está ocupado o fuera de su horario ahora. Elige a otro o agenda para más tarde.
            </p>
          ) : null
        ) : (
          <Grupo titulo={profesional ? `Hora libre de ${profesional.nombre}` : "Hora"} error={e.hora}>
            {!servicio || !profesional ? (
              <p className="text-sm text-muted-foreground">Elige el servicio y quién atiende para ver las horas libres.</p>
            ) : libres.length ? (
              libres.map((m) => (
                <Opcion key={m} activa={minuto === m} onClick={() => setMinuto(m)}>
                  <span className="cifra">{horaLegible(deMinutos(m))}</span>
                </Opcion>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No le quedan horas libres este día para este servicio.</p>
            )}
          </Grupo>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="cita-nota" className="text-sm text-muted-foreground">
            Nota (opcional)
          </label>
          <input
            id="cita-nota"
            name="nota"
            maxLength={200}
            defaultValue={estado.valores?.nota ?? ""}
            placeholder="Trae su propia máquina"
            className="h-11 rounded-lg border border-input px-3"
          />
          <p className="text-sm text-muted-foreground">Sin datos personales ni de salud del cliente.</p>
        </div>

        <ErrorFormulario texto={estado.error} />
        <BotonPrincipal type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : sinCita ? "Atender ahora" : "Agendar"}
        </BotonPrincipal>
      </form>
    </div>
  );
}

function Grupo({ titulo, error, children }: { titulo: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm text-muted-foreground">{titulo}</p>
      <div className={cn("flex flex-wrap gap-2")}>{children}</div>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
