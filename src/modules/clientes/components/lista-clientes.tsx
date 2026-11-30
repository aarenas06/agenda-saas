"use client";

import type { ClienteVista } from "../queries";

/** Lista de clientes: nombre, celular y nota. Al tocar uno se abre su ficha. */
export function ListaClientes({
  clientes,
  busqueda,
  hayMas,
  alElegir,
}: {
  clientes: ClienteVista[];
  busqueda: string;
  hayMas: boolean;
  alElegir: (id: string) => void;
}) {
  if (clientes.length === 0) {
    return (
      <p className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
        {busqueda ? `No hay clientes que coincidan con «${busqueda}».` : "Aún no hay clientes. Agrega el primero."}
      </p>
    );
  }

  return (
    <section aria-label="Clientes" className="rounded-lg border">
      <ul>
        {clientes.map((c) => (
          <li key={c.id} className="border-t first:border-t-0">
            <button
              type="button"
              onClick={() => alElegir(c.id)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-zinc-50"
            >
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">{c.nombre}</b>
                <span className="block truncate text-sm text-muted-foreground">
                  {[c.celular?.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3"), c.nota].filter(Boolean).join(" · ") ||
                    "Sin celular"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {hayMas ? (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground">
          Hay más clientes. Escribe parte del nombre o del celular para encontrarlo.
        </p>
      ) : null}
    </section>
  );
}
