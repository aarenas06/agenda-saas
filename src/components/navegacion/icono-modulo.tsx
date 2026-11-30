import {
  ChartColumn,
  CalendarDays,
  CreditCard,
  House,
  MapPin,
  Package,
  Scissors,
  User,
  Users,
  Banknote,
  type LucideProps,
} from "lucide-react";

import type { IconoModulo as Icono } from "@/lib/navegacion";

const ICONOS: Record<Icono, React.ComponentType<LucideProps>> = {
  inicio: House,
  agenda: CalendarDays,
  caja: Banknote,
  clientes: Users,
  servicios: Scissors,
  equipo: User,
  sedes: MapPin,
  inventario: Package,
  pagos: CreditCard,
  reportes: ChartColumn,
};

export function IconoModulo({ icono, ...props }: { icono: Icono } & LucideProps) {
  const Componente = ICONOS[icono];
  return <Componente aria-hidden="true" {...props} />;
}
