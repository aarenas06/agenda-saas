/**
 * Datos de ejemplo del prototipo (Inicio, Agenda y Caja).
 * Se usan mientras Agenda (Fase 2) y Caja (Fase 3) no tengan tablas propias.
 * NADA de esto se guarda: cuando el módulo real exista, sus datos salen de la base.
 */

export const PROFESIONALES = ["Andrés", "Camilo", "Johan"] as const;

export type TipoItem = "servicio" | "producto";
export type Item = {
  id: string;
  tipo: TipoItem;
  nombre: string;
  precio: number;
  minutos?: number;
  existencias?: number;
};

export const ITEMS: Item[] = [
  { id: "s1", tipo: "servicio", nombre: "Corte", precio: 25000, minutos: 30 },
  { id: "s2", tipo: "servicio", nombre: "Barba", precio: 15000, minutos: 20 },
  { id: "s3", tipo: "servicio", nombre: "Corte + barba", precio: 35000, minutos: 45 },
  { id: "s4", tipo: "servicio", nombre: "Cejas", precio: 8000, minutos: 10 },
  { id: "p1", tipo: "producto", nombre: "Cera para cabello", precio: 28000, existencias: 5 },
  { id: "p2", tipo: "producto", nombre: "Shampoo", precio: 22000, existencias: 2 },
];

export const item = (id: string) => ITEMS.find((i) => i.id === id)!;

export const CLIENTES = [
  "Carlos Perdomo",
  "Julián Trujillo",
  "Mateo Cabrera",
  "Santiago Vargas",
  "Felipe Rojas",
  "Esteban Polanía",
  "Andrés Medina",
];

export const METODOS = ["Efectivo", "Nequi", "Daviplata", "Otro"] as const;
export type Metodo = (typeof METODOS)[number];

export type EstadoCita = "agendada" | "llego" | "pagada";
export type Cita = {
  id: number;
  pro: number;
  inicio: number; // minutos desde medianoche
  cliente: string;
  telefono: string;
  servicio: string; // id de ITEMS
  estado: EstadoCita;
  metodo?: Metodo;
  sinCita?: boolean;
};

/** Hora fija del ejemplo: 10:40 a. m. */
export const AHORA = 10 * 60 + 40;
export const APERTURA = 8 * 60;
export const CIERRE = 19 * 60;

export const citasEjemplo = (): Cita[] => [
  {
    id: 1,
    pro: 0,
    inicio: 540,
    cliente: "Carlos Perdomo",
    telefono: "3104567890",
    servicio: "s1",
    estado: "pagada",
    metodo: "Nequi",
  },
  { id: 2, pro: 0, inicio: 630, cliente: "Julián Trujillo", telefono: "3156781234", servicio: "s3", estado: "llego" },
  { id: 3, pro: 0, inicio: 780, cliente: "Mateo Cabrera", telefono: "3201239876", servicio: "s1", estado: "agendada" },
  {
    id: 4,
    pro: 1,
    inicio: 570,
    cliente: "Santiago Vargas",
    telefono: "3009871234",
    servicio: "s2",
    estado: "pagada",
    metodo: "Efectivo",
  },
  {
    id: 5,
    pro: 1,
    inicio: 615,
    cliente: "Cliente general",
    telefono: "",
    servicio: "s1",
    estado: "llego",
    sinCita: true,
  },
  { id: 6, pro: 1, inicio: 690, cliente: "Felipe Rojas", telefono: "3112223344", servicio: "s1", estado: "agendada" },
  {
    id: 7,
    pro: 2,
    inicio: 660,
    cliente: "Esteban Polanía",
    telefono: "3175554433",
    servicio: "s3",
    estado: "agendada",
  },
  { id: 8, pro: 2, inicio: 900, cliente: "Andrés Medina", telefono: "3018889900", servicio: "s4", estado: "agendada" },
];

export const BLOQUEOS = [{ pro: 2, inicio: 750, fin: 810, texto: "Almuerzo" }];

export type Cobro = { metodo: Metodo; pro: number | null; cliente: string; lineas: [string, number][] };

export const cobrosEjemplo = (): Cobro[] => [
  { metodo: "Nequi", pro: 0, cliente: "Carlos Perdomo", lineas: [["s1", 1]] },
  { metodo: "Efectivo", pro: 1, cliente: "Santiago Vargas", lineas: [["s2", 1]] },
  {
    metodo: "Efectivo",
    pro: 0,
    cliente: "Cliente general",
    lineas: [
      ["s1", 1],
      ["p1", 1],
    ],
  },
  { metodo: "Nequi", pro: 0, cliente: "Cliente general", lineas: [["s2", 1]] },
  { metodo: "Efectivo", pro: 2, cliente: "Cliente general", lineas: [["s4", 1]] },
];

export const CAJA_EJEMPLO = { abierta: true, desde: "8:05 a. m.", base: 50000 };

// ---------- Cálculos (puros, con pruebas en tests/unit/demo.test.ts) ----------

export const totalCobro = (c: Pick<Cobro, "lineas">) => c.lineas.reduce((a, [id, q]) => a + item(id).precio * q, 0);
export const totalVentas = (cobros: Cobro[]) => cobros.reduce((a, c) => a + totalCobro(c), 0);

export const ventasPorMetodo = (cobros: Cobro[]) =>
  METODOS.map((m) => [m, totalVentas(cobros.filter((c) => c.metodo === m))] as const);

export const ventasPorTipo = (cobros: Cobro[]) =>
  (["servicio", "producto"] as const).map(
    (t) =>
      [
        t === "servicio" ? "Servicios" : "Productos",
        cobros.reduce(
          (a, c) =>
            a + c.lineas.filter(([id]) => item(id).tipo === t).reduce((b, [id, q]) => b + item(id).precio * q, 0),
          0,
        ),
      ] as const,
  );

/** Profesionales ordenados por servicios cobrados: [nombre, servicios, valor]. */
export const rankingProfesionales = (cobros: Cobro[]) =>
  PROFESIONALES.map((nombre, i) => {
    let n = 0;
    let v = 0;
    for (const c of cobros.filter((x) => x.pro === i)) {
      for (const [id, q] of c.lineas) {
        if (item(id).tipo === "servicio") {
          n += q;
          v += item(id).precio * q;
        }
      }
    }
    return [nombre, n, v] as const;
  }).sort((a, b) => b[1] - a[1] || b[2] - a[2]);

export const existenciasDe = (id: string, cobros: Cobro[]) =>
  (item(id).existencias ?? 0) -
  cobros.reduce((a, c) => a + c.lineas.filter((l) => l[0] === id).reduce((b, l) => b + l[1], 0), 0) +
  (id === "p1" ? 1 : 0); // el ejemplo arranca con una cera ya vendida

/** ¿El profesional está libre en ese horario? (citas y bloqueos no se cruzan) */
export function horarioLibre(citas: Cita[], pro: number, inicio: number, minutos: number) {
  const fin = inicio + minutos;
  return (
    fin <= CIERRE &&
    !citas.some((c) => c.pro === pro && inicio < c.inicio + (item(c.servicio).minutos ?? 0) && c.inicio < fin) &&
    !BLOQUEOS.some((b) => b.pro === pro && inicio < b.fin && b.inicio < fin)
  );
}

// ---------- Formato de horas ----------

export function hora(m: number) {
  const h = Math.floor(m / 60);
  const p = h >= 12 ? "p. m." : "a. m.";
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${p}`;
}

export function horaCorta(m: number) {
  return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")}`;
}
