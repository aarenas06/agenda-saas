import { BarraNegocio } from "@/components/navegacion/barra-negocio";
import { MenuLateral } from "@/components/navegacion/menu-lateral";
import { exigirMembresia } from "@/lib/auth/sesion";
import { menuPara } from "@/lib/navegacion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { citasEjemplo } from "@/modules/demo/datos";

/**
 * Estructura de todas las pantallas de un negocio: menú lateral + barra superior + contenido.
 * La membresía (empresa y rol) sale de la base; si el usuario no pertenece, 404.
 */
export default async function LayoutNegocio({ children, params }: LayoutProps<"/panel/[empresa]">) {
  const { empresa: slug } = await params;
  const { empresa, rol, sedeId } = await exigirMembresia(slug);

  const supabase = await crearClienteServidor();
  const { data: sedes } = await supabase
    .from("sedes")
    .select("id, nombre")
    .eq("empresa_id", empresa.id)
    .eq("activa", true)
    .order("nombre");
  const sede = sedeId
    ? ((n) => (n ? `Sede ${n}` : null))(sedes?.find((s) => s.id === sedeId)?.nombre)
    : sedes?.length === 1
      ? `Sede ${sedes[0].nombre}`
      : sedes && sedes.length > 1
        ? "Todas las sedes"
        : null;

  // Mientras Caja no exista, el número de "por cobrar" sale del ejemplo.
  const porCobrar = citasEjemplo().filter((c) => c.estado === "llego").length;

  return (
    <div className="flex h-dvh overflow-hidden">
      <MenuLateral slug={slug} negocio={empresa.nombre} items={menuPara(rol)} porCobrar={porCobrar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <BarraNegocio negocio={empresa.nombre} sede={sede} rol={rol} suspendido={empresa.estado === "suspendida"} />
        <div className="relative min-h-0 flex-1 overflow-auto">{children}</div>
      </div>
    </div>
  );
}
