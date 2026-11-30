"use client";

import { useActionState } from "react";

import { Campo, Selector } from "@/components/ui/campo";
import { ErrorFormulario, useAlTerminar } from "@/components/ui/formulario";
import { BotonPrincipal } from "@/components/ui/opciones";
import type { AccionFormulario } from "@/lib/formularios";
import { MEDIOS_AUTORIZACION } from "../autorizacion";
import type { ClienteVista } from "../queries";
import type { CampoCliente } from "../schema";

/**
 * Crear (sin `cliente`: pide la autorización) o editar (con `cliente`).
 * `textoAutorizacion` viene de la base (texto vigente con el nombre del negocio); aquí solo se muestra.
 */
export function FormularioCliente({
  accion,
  alTerminar,
  profesionales,
  textoAutorizacion,
  cliente,
}: {
  accion: AccionFormulario<CampoCliente>;
  alTerminar: (mensaje?: string) => void;
  profesionales: { id: string; nombre: string }[];
  textoAutorizacion?: string;
  cliente?: ClienteVista;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useAlTerminar(estado, alTerminar);
  const v = estado.valores;
  const e = estado.campos ?? {};
  const preferido = v?.profesional_preferido_id ?? cliente?.profesionalPreferidoId ?? "";

  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {cliente ? <input type="hidden" name="id" value={cliente.id} /> : null}
      <Campo
        nombre="nombre"
        etiqueta="Nombre"
        defaultValue={v?.nombre ?? cliente?.nombre}
        error={e.nombre}
        autoComplete="off"
        required
      />
      <Campo
        nombre="celular"
        etiqueta="Celular (opcional)"
        type="tel"
        inputMode="tel"
        defaultValue={v?.celular ?? cliente?.celular ?? ""}
        error={e.celular}
        ayuda="Para recordarle la cita por WhatsApp."
      />
      <Campo nombre="profesional_preferido_id" etiqueta="Barbero preferido (opcional)" error={e.profesional_preferido_id}>
        {(control) => (
          <Selector {...control} defaultValue={preferido} key={preferido || "ninguno"}>
            {[{ id: "", nombre: "Ninguno" }, ...profesionales].map((p) => (
              <option key={p.id || "ninguno"} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
      <Campo
        nombre="nota"
        etiqueta="Nota (opcional)"
        defaultValue={v?.nota ?? cliente?.nota ?? ""}
        error={e.nota}
        maxLength={500}
        placeholder="Degradado bajo, número 1"
        ayuda="Cómo le gusta el corte. No escribas datos de salud ni nada delicado."
      />
      <div className="grid grid-cols-2 gap-4">
        <Campo
          nombre="correo"
          etiqueta="Correo (opcional)"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          defaultValue={v?.correo ?? cliente?.correo ?? ""}
          error={e.correo}
        />
        <Campo
          nombre="cumpleanos"
          etiqueta="Cumpleaños (opcional)"
          type="date"
          defaultValue={v?.cumpleanos ?? cliente?.cumpleanos ?? ""}
          error={e.cumpleanos}
        />
      </div>

      {cliente ? null : (
        <fieldset className="flex flex-col gap-3 rounded-lg border bg-zinc-50 p-4">
          <legend className="px-1 text-sm font-medium">Autorización de datos</legend>
          <p className="text-sm text-muted-foreground">Léele o envíale este texto al cliente:</p>
          <blockquote className="border-l-2 pl-3 text-sm">{textoAutorizacion}</blockquote>
          <label className="flex min-h-11 items-start gap-3">
            <input
              type="checkbox"
              name="autoriza"
              value="si"
              defaultChecked={v?.autoriza === "si"}
              className="mt-0.5 size-5 flex-none accent-primary"
            />
            <span className="text-base">El cliente aceptó</span>
          </label>
          {e.autoriza ? <p className="text-sm text-destructive">{e.autoriza}</p> : null}
          <Campo nombre="medio" etiqueta="¿Cómo lo aceptó?" error={e.medio}>
            {(control) => (
              <Selector {...control} defaultValue={v?.medio ?? "presencial"} key={v?.medio ?? "presencial"}>
                {Object.entries(MEDIOS_AUTORIZACION).map(([valor, texto]) => (
                  <option key={valor} value={valor}>
                    {texto}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        </fieldset>
      )}

      <ErrorFormulario texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : cliente ? "Guardar cambios" : "Guardar cliente"}
      </BotonPrincipal>
    </form>
  );
}
