import type { z } from "zod";

/**
 * Formularios: lo que una acción de servidor le responde a la pantalla.
 *
 *   { ok: true, mensaje }          → guardó bien (la pantalla cierra el panel y muestra el mensaje)
 *   { error }                      → error general (aviso rojo arriba del formulario)
 *   { campos: { nombre: "..." } }  → error en un campo (texto rojo debajo de ese campo)
 *   valores                        → lo que la persona escribió, para no borrárselo si hubo error
 */
export type EstadoFormulario<C extends string = string> = {
  ok?: boolean;
  mensaje?: string;
  error?: string;
  campos?: Partial<Record<C, string>>;
  valores?: Partial<Record<C, string>>;
  /** Id de lo que se creó (ej. el cliente nuevo), para quien lo necesite enseguida. */
  id?: string;
};

/** Lo que la persona escribió en esos campos (solo texto). */
export function valoresDe<C extends string>(formData: FormData, campos: readonly C[]): Partial<Record<C, string>> {
  const salida: Partial<Record<C, string>> = {};
  for (const campo of campos) {
    const valor = formData.get(campo);
    if (typeof valor === "string") salida[campo] = valor;
  }
  return salida;
}

/**
 * Valida el formulario con un esquema Zod (como el validar() de un Service en PHP).
 *
 *   const { datos, respuesta } = leerFormulario(esquemaProfesional, formData, ["nombre", "celular"]);
 *   if (!datos) return respuesta;   // ya trae los errores por campo y lo que escribió
 */
export function leerFormulario<S extends z.ZodType, C extends string>(
  esquema: S,
  formData: FormData,
  campos: readonly C[],
): { datos: z.output<S>; respuesta?: undefined } | { datos?: undefined; respuesta: EstadoFormulario<C> } {
  const resultado = esquema.safeParse(Object.fromEntries(formData));
  if (resultado.success) return { datos: resultado.data };

  const errores: Partial<Record<C, string>> = {};
  for (const issue of resultado.error.issues) {
    const campo = issue.path[0] as C;
    if (campos.includes(campo) && !errores[campo]) errores[campo] = issue.message;
  }
  // Un campo oculto inválido (un id manipulado) no tiene dónde mostrarse: va como error general.
  const respuesta: EstadoFormulario<C> = Object.keys(errores).length
    ? { campos: errores }
    : { error: "No se pudo guardar. Recarga la página e intenta de nuevo." };
  return { respuesta: { ...respuesta, valores: valoresDe(formData, campos) } };
}

/** Respuesta de error que conserva lo escrito. Con `campo`, el mensaje sale debajo de ese campo. */
export function conError<C extends string>(
  formData: FormData,
  campos: readonly C[],
  mensaje: string,
  campo?: C,
): EstadoFormulario<C> {
  const valores = valoresDe(formData, campos);
  if (campo) return { campos: { [campo]: mensaje } as Partial<Record<C, string>>, valores };
  return { error: mensaje, valores };
}

/** Una acción de servidor lista para un formulario (lo que recibe useActionState). */
export type AccionFormulario<C extends string = string> = (
  previo: EstadoFormulario<C>,
  formData: FormData,
) => Promise<EstadoFormulario<C>>;
