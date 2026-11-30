import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type CampoProps = {
  nombre: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  /** Contenido propio (ej. un <Selector>); si no se pasa, se pinta un <Input>. */
  children?: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => React.ReactNode;
} & Omit<React.ComponentProps<"input">, "name" | "id" | "children">;

/** Etiqueta + control + ayuda + error, con aria-invalid y aria-describedby conectados. */
export function Campo({ nombre, etiqueta, error, ayuda, children, ...props }: CampoProps) {
  const id = `campo-${nombre}`;
  const describedby = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null].filter(Boolean).join(" ");
  const control = {
    id,
    name: nombre,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedby || undefined,
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children ? children(control) : <Input {...control} {...props} />}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** <select> nativo con el mismo aspecto que Input (en el celular abre el selector del sistema). */
export function Selector({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "flex h-11 w-full rounded-lg border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
