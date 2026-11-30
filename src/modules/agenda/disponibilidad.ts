import { aMinutos, type Tramo } from "@/lib/horario";

/**
 * Horas libres para agendar (cálculo puro, sin base de datos). Lo usan la Agenda y,
 * después, la reserva en línea. La base vuelve a revisar todo al guardar.
 *
 * Todo en minutos desde la medianoche, hora de Colombia.
 */

export type Intervalo = [inicio: number, fin: number];

/**
 * Horas de inicio posibles (de `paso` en `paso` minutos) en que una cita de `duracion`
 * cabe completa dentro de un tramo del horario y no choca con nada ocupado (citas o bloqueos).
 * `desde`: no ofrecer horas antes de este minuto (para hoy: la hora actual).
 */
export function horasLibres({
  tramos,
  ocupados,
  duracion,
  desde = 0,
  paso = 15,
}: {
  tramos: Tramo[];
  ocupados: Intervalo[];
  duracion: number;
  desde?: number;
  paso?: number;
}): number[] {
  const libres: number[] = [];
  for (const [a, b] of tramos) {
    const inicioTramo = aMinutos(a);
    const finTramo = aMinutos(b);
    const primero = Math.max(inicioTramo, Math.ceil(desde / paso) * paso);
    for (let m = primero; m + duracion <= finTramo; m += paso) {
      if (!ocupados.some(([oi, of]) => m < of && m + duracion > oi)) libres.push(m);
    }
  }
  return libres;
}

/** ¿El rato [inicio, inicio + duracion) cae dentro del horario y no choca con nada? */
export function cabe(inicio: number, duracion: number, tramos: Tramo[], ocupados: Intervalo[]): boolean {
  const dentro = tramos.some(([a, b]) => aMinutos(a) <= inicio && inicio + duracion <= aMinutos(b));
  return dentro && !ocupados.some(([oi, of]) => inicio < of && inicio + duracion > oi);
}
