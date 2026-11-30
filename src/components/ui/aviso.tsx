"use client";

import { Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/** Mensaje corto abajo de la pantalla ("Cita agendada…"). Desaparece solo. */
export function useAviso() {
  const [texto, setTexto] = useState<string | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const mostrar = useCallback((t: string) => {
    setTexto(t);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setTexto(null), 2600);
  }, []);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  return { texto, mostrar };
}

export function Aviso({ texto }: { texto: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2"
    >
      {texto ? (
        <p className="flex max-w-[calc(100vw-32px)] items-center gap-2 rounded-lg bg-foreground px-4 py-3 text-sm text-background">
          <Check className="size-[18px] flex-none" aria-hidden="true" />
          {texto}
        </p>
      ) : null}
    </div>
  );
}
