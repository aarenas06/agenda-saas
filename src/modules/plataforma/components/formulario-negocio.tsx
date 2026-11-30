"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Campo, Selector } from "@/components/ui/campo";
import { crearNegocio } from "../actions";
import { TIPOS_NEGOCIO, type EstadoFormularioNegocio } from "../schema";

type Plan = { id: string; nombre: string };

export function FormularioNegocio({ planes }: { planes: Plan[] }) {
  const [estado, accion, enviando] = useActionState<EstadoFormularioNegocio, FormData>(crearNegocio, {});
  const v = estado.valores ?? {};
  const e = estado.campos ?? {};

  return (
    <form action={accion} className="flex flex-col gap-8" noValidate>
      <fieldset className="flex flex-col gap-6">
        <legend className="mb-4 text-base font-semibold">Negocio</legend>
        <Campo
          nombre="nombre"
          etiqueta="Nombre"
          defaultValue={v.nombre}
          error={e.nombre}
          autoComplete="organization"
          required
        />
        <Campo
          nombre="slug"
          etiqueta="Enlace de reservas (opcional)"
          ayuda="Si lo dejas vacío, sale del nombre. Ej. barberia-don-juan"
          defaultValue={v.slug}
          error={e.slug}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <Campo nombre="tipo_negocio" etiqueta="Tipo de negocio" error={e.tipo_negocio}>
          {(control) => (
            <Selector {...control} defaultValue={v.tipo_negocio ?? "barberia"}>
              {Object.entries(TIPOS_NEGOCIO).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        {planes.length > 0 ? (
          <Campo nombre="plan_id" etiqueta="Plan" error={e.plan_id}>
            {(control) => (
              <Selector {...control} defaultValue={v.plan_id ?? planes[0]?.id}>
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        ) : null}
        <Campo nombre="ciudad" etiqueta="Ciudad" defaultValue={v.ciudad ?? "Neiva"} error={e.ciudad} />
        <Campo
          nombre="celular"
          etiqueta="Celular (opcional)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={v.celular}
          error={e.celular}
        />
        <Campo nombre="documento" etiqueta="NIT o cédula (opcional)" defaultValue={v.documento} error={e.documento} />
      </fieldset>

      <fieldset className="flex flex-col gap-6">
        <legend className="mb-4 text-base font-semibold">Sede principal</legend>
        <Campo
          nombre="sede_nombre"
          etiqueta="Nombre de la sede"
          defaultValue={v.sede_nombre ?? "Principal"}
          error={e.sede_nombre}
        />
        <Campo
          nombre="sede_direccion"
          etiqueta="Dirección (opcional)"
          autoComplete="street-address"
          defaultValue={v.sede_direccion}
          error={e.sede_direccion}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-6">
        <legend className="mb-4 text-base font-semibold">Dueño</legend>
        <Campo
          nombre="dueno_nombre"
          etiqueta="Nombre completo"
          autoComplete="off"
          defaultValue={v.dueno_nombre}
          error={e.dueno_nombre}
          required
        />
        <Campo
          nombre="dueno_correo"
          etiqueta="Correo"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          ayuda="Le llega un enlace para crear su contraseña. Si ya tiene cuenta, solo se le agrega este negocio."
          defaultValue={v.dueno_correo}
          error={e.dueno_correo}
          required
        />
      </fieldset>

      {estado.confirmarVinculo ? (
        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-warning/40 px-4 py-3 text-base">
          <input type="checkbox" name="vincular_existente" value="si" className="mt-1 size-5 shrink-0" required />
          <span>Sí, ese correo es del dueño. Vincular su cuenta a este negocio.</span>
        </label>
      ) : null}

      {estado.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}

      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Creando…" : "Crear negocio"}
      </Button>
    </form>
  );
}
