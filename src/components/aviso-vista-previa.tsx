import { Eye } from "lucide-react";

/** Franja que avisa que la pantalla usa datos de ejemplo y no guarda nada. */
export function AvisoVistaPrevia({ fase }: { fase: string }) {
  return (
    <p className="mb-6 flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
      <Eye className="size-4 flex-none" aria-hidden="true" />
      <span>
        Vista previa con datos de ejemplo: puedes tocar todo, pero no se guarda nada. El módulo real llega en la {fase}.
      </span>
    </p>
  );
}
