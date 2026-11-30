"use client";

import { startTransition, useEffect, type FormEvent } from "react";

import type { EstadoFormulario } from "@/lib/formularios";

/** Llama `alTerminar` cuando la acción guardó bien (para cerrar el panel y mostrar el aviso). */
export function useAlTerminar(estado: EstadoFormulario, alTerminar: (mensaje?: string) => void) {
  useEffect(() => {
    if (estado.ok) alTerminar(estado.mensaje);
    // Solo cuando cambia el resultado de la acción.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
}

/** Error general del formulario (el que no pertenece a un campo). */
export function ErrorFormulario({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  );
}

/**
 * Envía un formulario a su acción SIN que React lo reinicie después.
 * Úsalo en formularios con estado propio (selectores controlados, casillas): con
 * <form action={...}> React vuelve los campos a sus valores iniciales tras enviar,
 * y la pantalla deja de mostrar lo que la persona eligió.
 *
 *   <form onSubmit={enviarSinReiniciar(enviar)}>
 */
export function enviarSinReiniciar(enviar: (formData: FormData) => void) {
  return (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    startTransition(() => enviar(datos));
  };
}
