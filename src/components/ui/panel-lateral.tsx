"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** Panel que entra por la derecha (en celular ocupa toda la pantalla). Se cierra con Escape o tocando afuera. */
export function PanelLateral({
  titulo,
  abierto,
  alCerrar,
  children,
}: {
  titulo: string;
  abierto: boolean;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      anterior?.focus?.();
    };
  }, [abierto, alCerrar]);

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-30">
      <div className="absolute inset-0 bg-foreground/25" onClick={alCerrar} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 w-full max-w-[420px] overflow-auto border-l bg-background px-6 pt-5 pb-6 outline-none"
      >
        <div className="mb-4 flex items-start gap-2">
          <h2 className="flex-1 text-2xl leading-tight font-semibold">{titulo}</h2>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar"
            className="-mt-1 -mr-2 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
