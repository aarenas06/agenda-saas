"use client";

import { Plus, UserPlus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { Campo, Selector } from "@/components/ui/campo";
import { BotonPrincipal } from "@/components/ui/opciones";
import { PanelLateral } from "@/components/ui/panel-lateral";
import { NOMBRE_ROL } from "@/lib/auth/permisos";
import type { RolMiembro } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { MiembroVista, ProfesionalVista } from "../queries";
import { ROLES_INVITABLES, puedeAsignarRol, type EstadoFormulario } from "../schema";

type Accion<C extends string = string> = (
  previo: EstadoFormulario<C>,
  formData: FormData,
) => Promise<EstadoFormulario<C>>;

type Props = {
  profesionales: ProfesionalVista[];
  miembros: MiembroVista[];
  limite: number | null;
  miRol: RolMiembro;
  miMiembroId: string;
  soloLectura: boolean;
  acciones: {
    crearProfesional: Accion<"nombre" | "celular">;
    editarProfesional: Accion<"nombre" | "celular">;
    cambiarEstadoProfesional: Accion;
    invitarMiembro: Accion<"nombre" | "correo" | "rol">;
    cambiarRolMiembro: Accion;
    cambiarEstadoMiembro: Accion;
  };
};

type Panel =
  | { tipo: "nuevo-profesional" }
  | { tipo: "profesional"; id: string }
  | { tipo: "acceso"; profesionalId: string }
  | { tipo: "invitar" }
  | { tipo: "miembro"; id: string }
  | null;

export function EquipoVista({ profesionales, miembros, limite, miRol, miMiembroId, soloLectura, acciones }: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const [verInactivos, setVerInactivos] = useState(false);
  const aviso = useAviso();
  const cerrar = () => setPanel(null);
  const exito = (mensaje?: string) => {
    setPanel(null);
    if (mensaje) aviso.mostrar(mensaje);
  };

  const activos = profesionales.filter((p) => p.activo);
  const inactivos = profesionales.filter((p) => !p.activo);
  const lleno = limite != null && activos.length >= limite;
  const profesional =
    panel && "id" in panel && panel.tipo === "profesional" ? profesionales.find((p) => p.id === panel.id) : undefined;
  const paraAcceso = panel?.tipo === "acceso" ? profesionales.find((p) => p.id === panel.profesionalId) : undefined;
  const miembro = panel?.tipo === "miembro" ? miembros.find((x) => x.id === panel.id) : undefined;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Equipo</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activos.length} {activos.length === 1 ? "profesional activo" : "profesionales activos"}
            {limite != null ? ` de ${limite} en tu plan` : ""}
          </p>
        </div>
        <button
          type="button"
          disabled={soloLectura || lleno}
          title={lleno ? "Llegaste al límite de tu plan" : undefined}
          onClick={() => setPanel({ tipo: "nuevo-profesional" })}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          <Plus className="size-5" aria-hidden="true" />
          Agregar profesional
        </button>
      </div>

      <section aria-labelledby="titulo-profesionales" className="rounded-lg border">
        <h2 id="titulo-profesionales" className="border-b px-4 py-3 text-base font-medium">
          Profesionales
          <span className="ml-2 text-sm font-normal text-muted-foreground">Aparecen como columnas en la agenda</span>
        </h2>
        {activos.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Aún no hay profesionales. Agrega al primero para empezar a agendar.
          </p>
        ) : (
          <ul>
            {activos.map((p) => (
              <FilaProfesional key={p.id} p={p} onClick={() => setPanel({ tipo: "profesional", id: p.id })} />
            ))}
          </ul>
        )}
        {inactivos.length ? (
          <div className="border-t px-4 py-2">
            <button
              type="button"
              onClick={() => setVerInactivos((v) => !v)}
              className="min-h-10 text-sm text-muted-foreground underline underline-offset-3"
            >
              {verInactivos ? "Ocultar desactivados" : `Ver desactivados (${inactivos.length})`}
            </button>
          </div>
        ) : null}
        {verInactivos ? (
          <ul className="border-t">
            {inactivos.map((p) => (
              <FilaProfesional key={p.id} p={p} onClick={() => setPanel({ tipo: "profesional", id: p.id })} />
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="titulo-cuentas" className="mt-6 rounded-lg border">
        <div className="flex items-center gap-3 border-b px-4 py-2">
          <h2 id="titulo-cuentas" className="flex-1 py-1 text-base font-medium">
            Personas con acceso
          </h2>
          <button
            type="button"
            disabled={soloLectura}
            onClick={() => setPanel({ tipo: "invitar" })}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            Invitar
          </button>
        </div>
        <ul>
          {miembros.map((x) => {
            const editable = x.id !== miMiembroId && puedeAsignarRol(miRol, x.rol);
            return (
              <li key={x.id} className="border-t first:border-t-0">
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => setPanel({ tipo: "miembro", id: x.id })}
                  className="flex min-h-14 w-full items-center gap-3 px-4 text-left enabled:hover:bg-zinc-50"
                >
                  <Inicial nombre={x.nombre} apagado={!x.activo} />
                  <span className="min-w-0 flex-1">
                    <b className={cn("block truncate font-medium", !x.activo && "text-muted-foreground")}>
                      {x.nombre}
                      {x.id === miMiembroId ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                    </b>
                    <span className="text-sm text-muted-foreground">
                      {NOMBRE_ROL[x.rol]}
                      {!x.activo ? " · sin acceso" : x.pendiente ? " · invitación pendiente" : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <PanelLateral titulo="Agregar profesional" abierto={panel?.tipo === "nuevo-profesional"} alCerrar={cerrar}>
        {panel?.tipo === "nuevo-profesional" ? (
          <FormProfesional accion={acciones.crearProfesional} onExito={exito} boton="Agregar" />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={profesional?.nombre ?? ""} abierto={Boolean(profesional)} alCerrar={cerrar}>
        {profesional ? (
          <>
            <FormProfesional
              accion={acciones.editarProfesional}
              onExito={exito}
              boton="Guardar cambios"
              p={profesional}
              disabled={soloLectura}
            />
            <div className="mt-6 flex flex-col gap-2 border-t pt-6">
              {profesional.activo && !profesional.miembroId ? (
                <button
                  type="button"
                  disabled={soloLectura}
                  onClick={() => setPanel({ tipo: "acceso", profesionalId: profesional.id })}
                  className="h-11 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
                >
                  Darle acceso a la app
                </button>
              ) : null}
              {profesional.miembroId ? (
                <p className="text-sm text-muted-foreground">Tiene cuenta: ve su agenda y lo que lleva ganado.</p>
              ) : null}
              <BotonEstado
                accion={acciones.cambiarEstadoProfesional}
                id={profesional.id}
                activo={profesional.activo}
                onExito={exito}
                disabled={soloLectura}
                textos={["Desactivar", "Reactivar"]}
              />
            </div>
          </>
        ) : null}
      </PanelLateral>

      <PanelLateral titulo="Darle acceso" abierto={Boolean(paraAcceso)} alCerrar={cerrar}>
        {paraAcceso ? (
          <FormInvitacion accion={acciones.invitarMiembro} onExito={exito} miRol={miRol} profesional={paraAcceso} />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo="Invitar a alguien" abierto={panel?.tipo === "invitar"} alCerrar={cerrar}>
        {panel?.tipo === "invitar" ? (
          <FormInvitacion accion={acciones.invitarMiembro} onExito={exito} miRol={miRol} />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={miembro?.nombre ?? ""} abierto={Boolean(miembro)} alCerrar={cerrar}>
        {miembro ? (
          <>
            <FormRol
              accion={acciones.cambiarRolMiembro}
              miembro={miembro}
              miRol={miRol}
              onExito={exito}
              disabled={soloLectura || !miembro.activo}
            />
            <div className="mt-6 border-t pt-6">
              <BotonEstado
                accion={acciones.cambiarEstadoMiembro}
                id={miembro.id}
                activo={miembro.activo}
                onExito={exito}
                disabled={soloLectura}
                textos={["Quitar acceso", "Devolver acceso"]}
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {miembro.activo
                  ? "No borra nada: su historial se conserva y puedes devolverle el acceso cuando quieras."
                  : "Podrá volver a entrar con su misma cuenta."}
              </p>
            </div>
          </>
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}

// ---------- Piezas ----------

function Inicial({ nombre, apagado }: { nombre: string; apagado?: boolean }) {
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

function FilaProfesional({ p, onClick }: { p: ProfesionalVista; onClick: () => void }) {
  return (
    <li className="border-t first:border-t-0">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full items-center gap-3 px-4 text-left hover:bg-zinc-50"
      >
        <Inicial nombre={p.nombre} apagado={!p.activo} />
        <span className="min-w-0 flex-1">
          <b className={cn("block truncate font-medium", !p.activo && "text-muted-foreground")}>{p.nombre}</b>
          <span className="cifra text-sm text-muted-foreground">
            {p.celular ? p.celular.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3") : "Sin celular"}
          </span>
        </span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs whitespace-nowrap",
            !p.activo
              ? "bg-secondary text-muted-foreground"
              : p.miembroId
                ? "bg-success/10 text-success"
                : "bg-secondary text-muted-foreground",
          )}
        >
          {!p.activo ? "Desactivado" : p.miembroId ? "Con acceso" : "Sin acceso"}
        </span>
      </button>
    </li>
  );
}

/** Llama onExito cuando la acción termina bien. */
function useExito(estado: EstadoFormulario, onExito: (m?: string) => void) {
  useEffect(() => {
    if (estado.ok) onExito(estado.mensaje);
    // Solo cuando cambia el resultado de la acción.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
}

function ErrorGeneral({ texto }: { texto?: string }) {
  return texto ? (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  ) : null;
}

function FormProfesional({
  accion,
  onExito,
  boton,
  p,
  disabled,
}: {
  accion: Accion<"nombre" | "celular">;
  onExito: (m?: string) => void;
  boton: string;
  p?: ProfesionalVista;
  disabled?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useExito(estado, onExito);
  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {p ? <input type="hidden" name="id" value={p.id} /> : null}
      <Campo
        nombre="nombre"
        etiqueta="Nombre"
        defaultValue={estado.valores?.nombre ?? p?.nombre}
        error={estado.campos?.nombre}
        autoComplete="off"
        required
      />
      <Campo
        nombre="celular"
        etiqueta="Celular (opcional)"
        type="tel"
        inputMode="tel"
        defaultValue={estado.valores?.celular ?? p?.celular ?? ""}
        error={estado.campos?.celular}
        ayuda="Para escribirle por WhatsApp. No se muestra a los clientes."
      />
      <ErrorGeneral texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando || disabled}>
        {enviando ? "Guardando…" : boton}
      </BotonPrincipal>
    </form>
  );
}

function FormInvitacion({
  accion,
  onExito,
  miRol,
  profesional,
}: {
  accion: Accion<"nombre" | "correo" | "rol">;
  onExito: (m?: string) => void;
  miRol: RolMiembro;
  profesional?: ProfesionalVista;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useExito(estado, onExito);
  const roles = ROLES_INVITABLES.filter((r) => puedeAsignarRol(miRol, r));
  return (
    <form action={enviar} className="flex flex-col gap-6" noValidate>
      {profesional ? (
        <>
          <input type="hidden" name="profesional_id" value={profesional.id} />
          <input type="hidden" name="rol" value="profesional" />
          <input type="hidden" name="nombre" value={profesional.nombre} />
          <p className="text-base text-muted-foreground">
            {profesional.nombre} podrá ver su agenda y lo que lleva ganado. No verá la caja ni a los demás
            profesionales.
          </p>
        </>
      ) : (
        <>
          <Campo
            nombre="nombre"
            etiqueta="Nombre completo"
            autoComplete="off"
            defaultValue={estado.valores?.nombre}
            error={estado.campos?.nombre}
            required
          />
          <Campo nombre="rol" etiqueta="Rol" error={estado.campos?.rol}>
            {(control) => (
              <Selector {...control} defaultValue={estado.valores?.rol ?? "cajero"}>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {NOMBRE_ROL[r]}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        </>
      )}
      <Campo
        nombre="correo"
        etiqueta="Correo"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        defaultValue={estado.valores?.correo}
        error={estado.campos?.correo}
        ayuda="Le llega un enlace para crear su contraseña."
        required
      />
      {profesional ? <ErrorGeneral texto={estado.campos?.rol} /> : null}
      <ErrorGeneral texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar invitación"}
      </BotonPrincipal>
    </form>
  );
}

function FormRol({
  accion,
  miembro,
  miRol,
  onExito,
  disabled,
}: {
  accion: Accion;
  miembro: MiembroVista;
  miRol: RolMiembro;
  onExito: (m?: string) => void;
  disabled?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useExito(estado, onExito);
  const roles = ROLES_INVITABLES.filter((r) => puedeAsignarRol(miRol, r));
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="miembro_id" value={miembro.id} />
      <Campo nombre="rol" etiqueta="Rol">
        {(control) => (
          <Selector {...control} defaultValue={miembro.rol} disabled={disabled}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {NOMBRE_ROL[r]}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
      {miembro.rol === "profesional" && miembro.profesionalId ? (
        <p className="text-sm text-muted-foreground">
          Si deja de ser profesional, su columna en la agenda queda sin cuenta.
        </p>
      ) : null}
      <ErrorGeneral texto={estado.error} />
      <BotonPrincipal type="submit" disabled={enviando || disabled}>
        {enviando ? "Guardando…" : "Guardar rol"}
      </BotonPrincipal>
    </form>
  );
}

function BotonEstado({
  accion,
  id,
  activo,
  onExito,
  disabled,
  textos,
}: {
  accion: Accion;
  id: string;
  activo: boolean;
  onExito: (m?: string) => void;
  disabled?: boolean;
  textos: [string, string];
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  useExito(estado, onExito);
  return (
    <form action={enviar} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="activo" value={activo ? "false" : "true"} />
      <ErrorGeneral texto={estado.error} />
      <button
        type="submit"
        disabled={enviando || disabled}
        className={cn(
          "h-11 rounded-lg px-4 font-medium disabled:opacity-50",
          activo ? "text-destructive hover:bg-destructive/5" : "bg-secondary hover:bg-zinc-200",
        )}
      >
        {activo ? textos[0] : textos[1]}
      </button>
    </form>
  );
}
