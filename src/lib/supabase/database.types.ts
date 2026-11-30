/**
 * Tipos de la base de datos.
 *
 * Escritos a mano para la Fase 0 con el mismo formato que genera la CLI.
 * Cuando tengas Supabase local corriendo, regénéralos con:
 *   npm run db:tipos
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Tabla<Fila, Insertar, Relaciones = []> = {
  Row: Fila;
  Insert: Insertar;
  Update: Partial<Insertar>;
  Relationships: Relaciones;
};

export type RolMiembro = "dueno" | "administrador" | "cajero" | "profesional";
export type EstadoEmpresa = "activa" | "suspendida" | "baja";
export type EstadoCita = "reservada" | "confirmada" | "en_curso" | "atendida" | "cancelada" | "no_llego";

export type Database = {
  public: {
    Tables: {
      planes: Tabla<
        {
          id: string;
          codigo: string;
          nombre: string;
          limites: Json;
          activo: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        { id?: string; codigo: string; nombre: string; limites?: Json; activo?: boolean }
      >;
      empresas: Tabla<
        {
          id: string;
          nombre: string;
          slug: string;
          tipo_negocio: string;
          documento: string | null;
          ciudad: string;
          celular: string | null;
          estado: EstadoEmpresa;
          plan_id: string | null;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          nombre: string;
          slug: string;
          tipo_negocio?: string;
          documento?: string | null;
          ciudad?: string;
          celular?: string | null;
          estado?: EstadoEmpresa;
          plan_id?: string | null;
        },
        [
          {
            foreignKeyName: "empresas_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "planes";
            referencedColumns: ["id"];
          },
        ]
      >;
      sedes: Tabla<
        {
          id: string;
          empresa_id: string;
          nombre: string;
          direccion: string | null;
          ciudad: string | null;
          celular: string | null;
          zona_horaria: string;
          /** Horario semanal de atención (ver src/lib/horario.ts). */
          horario: Json;
          activa: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          nombre: string;
          direccion?: string | null;
          ciudad?: string | null;
          celular?: string | null;
          zona_horaria?: string;
          horario?: Json;
          activa?: boolean;
        },
        [
          {
            foreignKeyName: "sedes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ]
      >;
      perfiles: Tabla<
        {
          id: string;
          nombre_completo: string | null;
          celular: string | null;
          created_at: string;
          updated_at: string;
        },
        { id: string; nombre_completo?: string | null; celular?: string | null }
      >;
      miembros: Tabla<
        {
          id: string;
          empresa_id: string;
          usuario_id: string;
          rol: RolMiembro;
          sede_id: string | null;
          activo: boolean;
          aceptado_at: string | null;
          nombre_invitacion: string | null;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          usuario_id: string;
          rol: RolMiembro;
          nombre_invitacion?: string | null;
          sede_id?: string | null;
          activo?: boolean;
        },
        [
          {
            foreignKeyName: "miembros_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "miembros_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      profesionales: Tabla<
        {
          id: string;
          empresa_id: string;
          sede_id: string;
          nombre: string;
          celular: string | null;
          miembro_id: string | null;
          /** Horario propio; null = el de la sede. */
          horario: Json | null;
          activo: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          sede_id: string;
          nombre: string;
          celular?: string | null;
          miembro_id?: string | null;
          horario?: Json | null;
          activo?: boolean;
        }
      >;
      servicios: Tabla<
        {
          id: string;
          empresa_id: string;
          nombre: string;
          duracion_min: number;
          /** Pesos COP (bigint en la base, entero aquí). */
          precio: number;
          activo: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          nombre: string;
          duracion_min: number;
          precio: number;
          activo?: boolean;
        }
      >;
      servicios_profesionales: Tabla<
        {
          id: string;
          empresa_id: string;
          servicio_id: string;
          profesional_id: string;
          /** null = cobra el precio del servicio. */
          precio: number | null;
          activo: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          servicio_id: string;
          profesional_id: string;
          precio?: number | null;
          activo?: boolean;
        }
      >;
      clientes: Tabla<
        {
          id: string;
          empresa_id: string;
          nombre: string;
          celular: string | null;
          correo: string | null;
          /** YYYY-MM-DD */
          cumpleanos: string | null;
          profesional_preferido_id: string | null;
          nota: string | null;
          activo: boolean;
          anonimizado_at: string | null;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          nombre: string;
          celular?: string | null;
          correo?: string | null;
          cumpleanos?: string | null;
          profesional_preferido_id?: string | null;
          nota?: string | null;
          activo?: boolean;
        }
      >;
      autorizaciones_datos: Tabla<
        {
          id: string;
          empresa_id: string;
          cliente_id: string;
          otorgada: boolean;
          medio: "presencial" | "whatsapp" | "llamada" | "reserva_web";
          version: string;
          texto: string;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          empresa_id: string;
          cliente_id: string;
          otorgada: boolean;
          medio: "presencial" | "whatsapp" | "llamada" | "reserva_web";
          version: string;
          texto: string;
        }
      >;
      textos_autorizacion: Tabla<
        { version: string; plantilla: string; vigente: boolean; created_at: string },
        { version: string; plantilla: string; vigente?: boolean }
      >;
      bloqueos: Tabla<
        {
          id: string;
          empresa_id: string;
          profesional_id: string;
          inicio: string;
          fin: string;
          motivo: "dia_libre" | "vacaciones" | "diligencia" | "otro";
          nota: string | null;
          activo: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          id?: string;
          empresa_id: string;
          profesional_id: string;
          inicio: string;
          fin: string;
          motivo: "dia_libre" | "vacaciones" | "diligencia" | "otro";
          nota?: string | null;
          activo?: boolean;
        }
      >;
      citas: Tabla<
        {
          id: string;
          empresa_id: string;
          sede_id: string;
          profesional_id: string;
          servicio_id: string;
          cliente_id: string | null;
          inicio: string;
          fin: string;
          precio: number;
          estado: EstadoCita;
          origen: "panel" | "sin_cita" | "reserva_web";
          nota: string | null;
          motivo_cancelacion: string | null;
          created_at: string;
          updated_at: string;
          created_by: string | null;
        },
        {
          empresa_id: string;
          profesional_id: string;
          servicio_id: string;
          cliente_id?: string | null;
          inicio: string;
          estado?: EstadoCita;
          origen?: "panel" | "sin_cita";
          nota?: string | null;
          motivo_cancelacion?: string | null;
        }
      >;
      super_admins: Tabla<
        { usuario_id: string; created_at: string; created_by: string | null },
        { usuario_id: string }
      >;
      auditoria: Tabla<
        {
          id: number;
          empresa_id: string | null;
          usuario_id: string | null;
          rol_db: string;
          tabla: string;
          registro_id: string | null;
          accion: "INSERT" | "UPDATE" | "DELETE";
          antes: Json | null;
          despues: Json | null;
          ip: string | null;
          created_at: string;
        },
        // Solo service_role inserta a mano (los triggers hacen el resto); authenticated no tiene INSERT.
        {
          empresa_id?: string | null;
          usuario_id?: string | null;
          rol_db: string;
          tabla: string;
          registro_id?: string | null;
          accion: "INSERT" | "UPDATE" | "DELETE";
          antes?: Json | null;
          despues?: Json | null;
          ip?: string | null;
        }
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      crear_cliente: {
        Args: {
          p_empresa: string;
          p_nombre: string;
          p_celular: string | null;
          p_correo: string | null;
          p_cumpleanos: string | null;
          p_profesional: string | null;
          p_nota: string | null;
          p_medio: string;
        };
        Returns: string;
      };
      anonimizar_cliente: {
        Args: { p_cliente: string };
        Returns: undefined;
      };
      guardar_servicio: {
        Args: {
          p_empresa: string;
          p_id: string | null;
          p_nombre: string;
          p_duracion_min: number;
          p_precio: number;
          p_profesionales: Json;
        };
        Returns: string;
      };
      crear_empresa: {
        Args: {
          p_nombre: string;
          p_slug: string;
          p_tipo_negocio: string;
          p_ciudad: string | null;
          p_celular: string | null;
          p_documento: string | null;
          p_plan_id: string | null;
          p_sede_nombre: string | null;
          p_sede_direccion: string | null;
          p_dueno_id: string;
        };
        Returns: string;
      };
      mis_invitaciones: {
        Args: Record<string, never>;
        Returns: { miembro_id: string; empresa: string; rol: RolMiembro; created_at: string }[];
      };
      responder_invitacion: {
        Args: { p_miembro: string; p_aceptar: boolean };
        Returns: undefined;
      };
      usuario_por_correo: {
        Args: { p_correo: string };
        Returns: string | null;
      };
    };
    Enums: {
      rol_miembro: RolMiembro;
      estado_empresa: EstadoEmpresa;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
