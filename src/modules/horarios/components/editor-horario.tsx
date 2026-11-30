"use client";

import { useState } from "react";

import { Selector } from "@/components/ui/campo";
import { DIAS, HORAS, horaLegible, type DiaSemana, type HorarioSemanal, type Tramo } from "@/lib/horario";
import { cn } from "@/lib/utils";

/**
 * Editor del horario semanal. Por cada día: abierto o no, un tramo (mañana) y, si se quiere,
 * un segundo tramo (tarde, después del almuerzo). Escribe campos con los nombres que lee
 * horarioDesdeFormulario (src/lib/horario.ts). Guarda su estado propio para no perderlo si hay error.
 */
export function EditorHorario({ inicial, disabled }: { inicial: HorarioSemanal; disabled?: boolean }) {
  const [horario, setHorario] = useState<HorarioSemanal>(inicial);

  function cambiar(dia: DiaSemana, tramos: Tramo[]) {
    setHorario((actual) => ({ ...actual, [dia]: tramos }));
  }

  function copiarATodos(dia: DiaSemana) {
    setHorario((actual) =>
      Object.fromEntries(DIAS.map(({ dia: d }) => [d, d === "7" ? actual[d] : actual[dia]])) as HorarioSemanal,
    );
  }

  return (
    <div className="flex flex-col divide-y rounded-lg border">
      {DIAS.map(({ dia, nombre }) => {
        const tramos = horario[dia];
        const abierto = tramos.length > 0;
        return (
          <fieldset key={dia} disabled={disabled} className="flex flex-col gap-2 px-3 py-3">
            <div className="flex min-h-10 items-center gap-3">
              <label className="flex flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  name={`abierto_${dia}`}
                  value="si"
                  checked={abierto}
                  onChange={(e) => cambiar(dia, e.target.checked ? [["08:00", "19:00"]] : [])}
                  className="size-5 accent-primary"
                />
                <span className={cn("font-medium", !abierto && "text-muted-foreground")}>{nombre}</span>
              </label>
              {!abierto ? <span className="text-sm text-muted-foreground">No trabaja</span> : null}
              {abierto && dia === "1" ? (
                <button
                  type="button"
                  onClick={() => copiarATodos("1")}
                  className="text-sm text-muted-foreground underline underline-offset-3"
                >
                  Copiar a lunes–sábado
                </button>
              ) : null}
            </div>

            {abierto ? (
              <>
                <FilaTramo
                  dia={dia}
                  n={1}
                  tramo={tramos[0]}
                  alCambiar={(t) => cambiar(dia, [t, ...tramos.slice(1)])}
                />
                {tramos[1] ? (
                  <FilaTramo
                    dia={dia}
                    n={2}
                    tramo={tramos[1]}
                    alCambiar={(t) => cambiar(dia, [tramos[0], t])}
                    alQuitar={() => cambiar(dia, [tramos[0]])}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => cambiar(dia, [[tramos[0][0], "12:00"], ["14:00", tramos[0][1]]])}
                    className="self-start text-sm text-muted-foreground underline underline-offset-3"
                  >
                    Agregar almuerzo (partir el día)
                  </button>
                )}
              </>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}

function FilaTramo({
  dia,
  n,
  tramo,
  alCambiar,
  alQuitar,
}: {
  dia: DiaSemana;
  n: 1 | 2;
  tramo: Tramo;
  alCambiar: (t: Tramo) => void;
  alQuitar?: () => void;
}) {
  const [inicio, fin] = tramo;
  return (
    <div className="flex items-center gap-2">
      <Selector
        name={`ini${n}_${dia}`}
        aria-label={`Entrada ${n === 2 ? "de la tarde" : ""}`}
        value={inicio}
        onChange={(e) => alCambiar([e.target.value, fin])}
        className="h-10 flex-1 text-sm"
      >
        {HORAS.slice(0, -1).map((h) => (
          <option key={h} value={h}>
            {horaLegible(h)}
          </option>
        ))}
      </Selector>
      <span className="text-sm text-muted-foreground">a</span>
      <Selector
        name={`fin${n}_${dia}`}
        aria-label={`Salida ${n === 2 ? "de la tarde" : ""}`}
        value={fin}
        onChange={(e) => alCambiar([inicio, e.target.value])}
        className="h-10 flex-1 text-sm"
      >
        {HORAS.slice(1).map((h) => (
          <option key={h} value={h}>
            {horaLegible(h)}
          </option>
        ))}
      </Selector>
      {alQuitar ? (
        <button
          type="button"
          onClick={alQuitar}
          aria-label="Quitar la tarde"
          className="h-10 rounded-lg px-2 text-sm text-muted-foreground hover:bg-zinc-100"
        >
          Quitar
        </button>
      ) : null}
    </div>
  );
}
