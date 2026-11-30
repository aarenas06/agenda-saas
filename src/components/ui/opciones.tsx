"use client";

import { cn } from "@/lib/utils";
import { METODOS, type Metodo } from "@/modules/demo/datos";

/** Botón de opción que se marca (servicio, profesional, hora). */
export function Opcion({
  activa,
  onClick,
  children,
  disabled,
}: {
  activa: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-lg border px-3.5 text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50",
        activa && "border-foreground bg-secondary shadow-[inset_0_0_0_1px_var(--foreground)]",
      )}
    >
      {children}
    </button>
  );
}

export function Metodos({
  actual,
  alElegir,
  disabled,
}: {
  actual: Metodo;
  alElegir: (m: Metodo) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-4 gap-1 rounded-lg bg-secondary p-0.5" role="group" aria-label="Método de pago">
      {METODOS.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={actual === m}
          disabled={disabled}
          onClick={() => alElegir(m)}
          className={cn(
            "h-10 rounded-md text-sm text-muted-foreground",
            actual === m && "bg-background font-medium text-foreground shadow-[0_0_0_1px_var(--border)]",
          )}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function BotonPrincipal({ children, className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
