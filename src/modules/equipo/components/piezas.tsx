"use client";

import { cn } from "@/lib/utils";

/** Círculo con la inicial del nombre. */
export function Inicial({ nombre, apagado }: { nombre: string; apagado?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 flex-none place-items-center rounded-full bg-secondary text-sm font-semibold",
        apagado && "text-muted-foreground",
      )}
    >
      {nombre.charAt(0).toUpperCase()}
    </span>
  );
}
