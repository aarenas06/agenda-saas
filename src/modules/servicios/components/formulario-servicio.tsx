"use client";

import { useActionState, useState } from "react";

import { Campo, Selector } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import { formatearCOP } from "@/lib/formato";
import type { AccionFormulario } from "@/lib/formularios";
import { cn } from "@/lib/utils";
import type { ProfesionalOpcion, ServicioVista } from "../queries";
import { DURACIONES, precio, type CampoServicio } from "../schema";

/** Muestra "1 h 30 min" en vez de "90 min". */
export function textoDuracion(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (!horas) return `${resto} min`;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

/** Crear (sin `servicio`) o editar (con `servicio`). */
export function FormularioServicio({
  accion,
  alTerminar,
  profesionales,
  servicio,
  disabled,
}: {
  accion: AccionFormulario<CampoServicio>;
  alTerminar: (mensaje?: string) => void;
  profesionales: ProfesionalOpcion[];
  servicio?: ServicioVista;
  disabled?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const v = estado.valores;

  // Quién lo hace: en estado propio para que no se pierda si hay un error.
  // Servicio nuevo: lo hacen todos; editar: los que ya lo hacen.
  const [marcados, setMarcados] = useState<Set<string>>(
    () => new Set(servicio ? servicio.profesionales.map((p) => p.profesionalId) : profesionales.map((p) => p.id)),
  );
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (servicio?.profesionales ?? []).filter((p) => p.precio != null).map((p) => [p.profesionalId, String(p.precio)]),
    ),
  );
  const [precioBase, setPrecioBase] = useState(v?.precio ?? (servicio ? String(servicio.precio) : ""));

  function alternar(id: string) {
    setMarcados((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  const duracion = v?.duracion_min ?? String(servicio?.duracionMin ?? 30);
  const leido = precio.safeParse(precioBase);
  const base = leido.success ? leido.data : null; // para mostrarlo de guía en los precios propios

  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {servicio ? <input type="hidden" name="id" value={servicio.id} /> : null}
      <Campo
        nombre="nombre"
        etiqueta="Nombre"
        defaultValue={v?.nombre ?? servicio?.nombre}
        error={estado.campos?.nombre}
        autoComplete="off"
        placeholder="Corte, Barba, Corte + barba…"
        required
      />
      <div className="grid grid-cols-2 gap-4">
        <Campo
          nombre="precio"
          etiqueta="Precio"
          inputMode="numeric"
          value={precioBase}
          onChange={(e) => setPrecioBase(e.target.value)}
          error={estado.campos?.precio}
          placeholder="25.000"
          className="cifra"
          required
        />
        <Campo nombre="duracion_min" etiqueta="Duración" error={estado.campos?.duracion_min}>
          {(control) => (
            <Selector {...control} defaultValue={duracion} key={duracion}>
              {DURACIONES.map((min) => (
                <option key={min} value={min}>
                  {textoDuracion(min)}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Quién lo hace</legend>
        {profesionales.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no tienes profesionales. Agrégalos en Equipo.</p>
        ) : (
          profesionales.map((p) => {
            const marcado = marcados.has(p.id);
            return (
              <div key={p.id} className="flex min-h-11 items-center gap-3">
                <label className="flex flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    name="profesionales"
                    value={p.id}
                    checked={marcado}
                    onChange={() => alternar(p.id)}
                    // React restablece el formulario después de enviarlo: así vuelve a lo marcado, no al inicio.
                    ref={(el) => {
                      if (el) el.defaultChecked = marcado;
                    }}
                    className="size-5 accent-primary"
                  />
                  <span className={cn(!marcado && "text-muted-foreground")}>{p.nombre}</span>
                </label>
                {marcado ? (
                  <input
                    name={`precio_${p.id}`}
                    inputMode="numeric"
                    aria-label={`Precio propio de ${p.nombre} (opcional)`}
                    placeholder={base != null ? formatearCOP(base) : "Precio propio"}
                    value={precios[p.id] ?? ""}
                    onChange={(e) => setPrecios((actual) => ({ ...actual, [p.id]: e.target.value }))}
                    className="cifra h-10 w-32 rounded-lg border border-input px-3 text-right text-sm"
                  />
                ) : null}
              </div>
            );
          })
        )}
        <p className="text-sm text-muted-foreground">
          Deja el precio vacío para cobrar el del servicio. Escríbelo solo si ese profesional cobra distinto.
        </p>
        {estado.campos?.profesionales ? (
          <p className="text-sm text-destructive">{estado.campos.profesionales}</p>
        ) : null}
      </fieldset>

      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando || disabled}>
        {enviando ? "Guardando…" : servicio ? "Guardar cambios" : "Agregar servicio"}
      </BotonPrincipal>
    </form>
  );
}
