import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial de SIGET, con tablas, columnas, tipos y restricciones en español.
 * Reemplaza a la secuencia de migraciones previas (en inglés), descartada al renombrar todo.
 */
export class EsquemaInicial1730000000000 implements MigrationInterface {
  name = 'EsquemaInicial1730000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`

CREATE TYPE origen_avance AS ENUM (
    'programada',
    'libre'
);

CREATE TYPE estado_revision_avance AS ENUM (
    'pendiente',
    'revisado',
    'observado'
);

CREATE TYPE accion_auditoria AS ENUM (
    'crear',
    'actualizar',
    'eliminar'
);

CREATE TYPE decision_dictamen AS ENUM (
    'aprobado',
    'observado'
);

CREATE TYPE modalidad_defensa AS ENUM (
    'presencial',
    'virtual'
);

CREATE TYPE resultado_defensa AS ENUM (
    'aprobado',
    'desaprobado'
);

CREATE TYPE estado_defensa AS ENUM (
    'programada',
    'realizada'
);

CREATE TYPE estado_documento AS ENUM (
    'en_desarrollo',
    'en_designacion',
    'en_revision_jurado',
    'aprobado_jurado',
    'observado_jurado'
);

CREATE TYPE tipo_documento AS ENUM (
    'perfil',
    'proyecto'
);

CREATE TYPE tipo_evento AS ENUM (
    'reunion',
    'hito'
);

CREATE TYPE tipo_observacion AS ENUM (
    'general',
    'anclada'
);

CREATE TYPE estado_observacion AS ENUM (
    'abierta',
    'atendida',
    'resuelta',
    'descartada'
);

CREATE TYPE estado_envio AS ENUM (
    'en_designacion',
    'en_revision_jurado',
    'observado',
    'aprobado'
);

CREATE TYPE estado_tarea AS ENUM (
    'pendiente',
    'entregado',
    'observado',
    'aprobado'
);

CREATE TYPE modalidad_tesis AS ENUM (
    'tesis',
    'trabajo_investigacion',
    'suficiencia_profesional'
);

CREATE TYPE estado_tesis AS ENUM (
    'propuesta',
    'observada',
    'tema_aprobado',
    'en_desarrollo',
    'en_revision',
    'jurado',
    'sustentacion',
    'aprobada',
    'desaprobada',
    'archivada'
);

CREATE TYPE rol_tutor AS ENUM (
    'asesor',
    'coasesor',
    'metodologo'
);

CREATE TYPE rol_usuario AS ENUM (
    'universitario',
    'docente',
    'jurado',
    'administrador'
);

CREATE FUNCTION registro_auditoria_inmutable() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
      BEGIN
        RAISE EXCEPTION 'registro_auditoria es solo de inserción';
      END;
      $$;

CREATE TABLE periodos_academicos (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    codigo character varying(8) NOT NULL,
    inicia_en date NOT NULL,
    termina_en date NOT NULL,
    vigente boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_periodos_academicos_codigo CHECK (((codigo)::text ~ '^[0-9]{4}-(I|II)$'::text)),
    CONSTRAINT ck_periodos_academicos_fechas CHECK ((termina_en > inicia_en))
);

CREATE TABLE observaciones_avance (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    avance_id uuid NOT NULL,
    documento_id uuid NOT NULL,
    autor_id uuid NOT NULL,
    detalle text NOT NULL,
    tipo tipo_observacion DEFAULT 'general'::tipo_observacion NOT NULL,
    pagina integer,
    anclaje jsonb,
    bloqueante boolean DEFAULT true NOT NULL,
    estado estado_observacion DEFAULT 'abierta'::estado_observacion NOT NULL,
    respuesta text DEFAULT ''::text NOT NULL,
    respondida_en timestamp with time zone,
    resuelta_por uuid,
    resuelta_en timestamp with time zone
);

CREATE TABLE materiales_asignacion (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    asignacion_id uuid NOT NULL,
    nombre_original character varying(255) NOT NULL,
    clave_almacenamiento character varying(300) NOT NULL,
    tipo_mime character varying(100) NOT NULL,
    tamano_bytes integer NOT NULL,
    tipo character varying(12) NOT NULL,
    CONSTRAINT ck_materiales_asignacion_tipo CHECK (((tipo)::text = ANY ((ARRAY['documento'::character varying, 'imagen'::character varying])::text[])))
);

CREATE TABLE asignaciones (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    titulo character varying(200) NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    vence_en timestamp with time zone NOT NULL,
    creado_por uuid NOT NULL
);

CREATE TABLE registro_auditoria (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    entidad character varying(60) NOT NULL,
    entidad_id uuid NOT NULL,
    tesis_id uuid,
    accion accion_auditoria NOT NULL,
    actor_id uuid,
    cambios jsonb NOT NULL
);

CREATE TABLE menciones_carrera (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    carrera_id uuid NOT NULL,
    nombre character varying(120) NOT NULL,
    activo boolean DEFAULT true NOT NULL
);

CREATE TABLE carreras (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    nombre character varying(120) NOT NULL,
    activo boolean DEFAULT true NOT NULL
);

CREATE TABLE defensas (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    tesis_id uuid NOT NULL,
    inicia_en timestamp with time zone NOT NULL,
    modalidad modalidad_defensa NOT NULL,
    lugar character varying(200) NOT NULL,
    anotacion text DEFAULT ''::text NOT NULL,
    estado estado_defensa DEFAULT 'programada'::estado_defensa NOT NULL,
    realizada_en timestamp with time zone,
    programada_por uuid NOT NULL,
    cerrada_en timestamp with time zone,
    nota_final numeric(5,1),
    resultado resultado_defensa,
    cantidad_reprogramaciones integer DEFAULT 0 NOT NULL,
    observaciones_finales text DEFAULT ''::text NOT NULL,
    calificada_por uuid,
    CONSTRAINT ck_defensas_cerrada CHECK ((((cerrada_en IS NULL) AND (nota_final IS NULL) AND (resultado IS NULL)) OR ((cerrada_en IS NOT NULL) AND (nota_final IS NOT NULL) AND (resultado IS NOT NULL) AND (estado = 'realizada'::estado_defensa)))),
    CONSTRAINT ck_defensas_observaciones_finales CHECK ((char_length(observaciones_finales) <= 500)),
    CONSTRAINT ck_defensas_nota_final CHECK (((nota_final IS NULL) OR ((nota_final >= (0)::numeric) AND (nota_final <= (100)::numeric)))),
    CONSTRAINT ck_defensas_realizada CHECK ((((estado = 'programada'::estado_defensa) AND (realizada_en IS NULL)) OR ((estado = 'realizada'::estado_defensa) AND (realizada_en IS NOT NULL)))),
    CONSTRAINT ck_defensas_reprogramaciones CHECK (((cantidad_reprogramaciones >= 0) AND (cantidad_reprogramaciones <= 2)))
);

CREATE TABLE avances_documento (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    documento_id uuid NOT NULL,
    version integer NOT NULL,
    nombre_original character varying(255) NOT NULL,
    clave_almacenamiento character varying(300) NOT NULL,
    tipo_mime character varying(100) NOT NULL,
    tamano_bytes integer NOT NULL,
    comentario text DEFAULT ''::text NOT NULL,
    origen origen_avance DEFAULT 'libre'::origen_avance NOT NULL,
    tarea_id uuid,
    subido_por uuid NOT NULL,
    estado_revision estado_revision_avance DEFAULT 'pendiente'::estado_revision_avance NOT NULL,
    revisado_por uuid,
    revisado_en timestamp with time zone
);

CREATE TABLE eventos (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    tipo tipo_evento NOT NULL,
    titulo character varying(200) NOT NULL,
    detalle text DEFAULT ''::text NOT NULL,
    inicia_en timestamp with time zone NOT NULL,
    lugar character varying(200),
    tesis_id uuid,
    creado_por uuid NOT NULL,
    CONSTRAINT ck_eventos_tipo_tesis CHECK ((((tipo = 'hito'::tipo_evento) AND (tesis_id IS NULL)) OR ((tipo = 'reunion'::tipo_evento) AND (tesis_id IS NOT NULL))))
);

CREATE TABLE envios_formales (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    documento_id uuid NOT NULL,
    version integer NOT NULL,
    avance_id uuid NOT NULL,
    estado estado_envio NOT NULL,
    enviado_por uuid NOT NULL
);

CREATE TABLE miembros_jurado (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    tesis_id uuid NOT NULL,
    jurado_id uuid NOT NULL
);

CREATE TABLE notificaciones (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    usuario_id uuid NOT NULL,
    tipo character varying(30) NOT NULL,
    titulo character varying(200) NOT NULL,
    detalle character varying(500) DEFAULT ''::character varying NOT NULL,
    enlace character varying(300),
    leida_en timestamp with time zone
);

CREATE TABLE lineas_investigacion (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    nombre character varying(120) NOT NULL,
    activo boolean DEFAULT true NOT NULL
);

CREATE TABLE asesorias_estudiante (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    estudiante_id uuid NOT NULL,
    tutor_id uuid NOT NULL,
    rol rol_tutor DEFAULT 'asesor'::rol_tutor NOT NULL
);

CREATE TABLE votos_envio (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    envio_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    decision decision_dictamen NOT NULL,
    comentario text DEFAULT ''::text NOT NULL,
    checklist jsonb
);

CREATE TABLE tareas (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    asignacion_id uuid NOT NULL,
    tesis_id uuid NOT NULL,
    estado estado_tarea DEFAULT 'pendiente'::estado_tarea NOT NULL
);

CREATE TABLE tesis (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    codigo character varying(20) NOT NULL,
    titulo character varying(500) NOT NULL,
    linea character varying(120) NOT NULL,
    modalidad modalidad_tesis NOT NULL,
    estado estado_tesis DEFAULT 'propuesta'::estado_tesis NOT NULL,
    periodo character varying(10) NOT NULL,
    estudiante_id uuid NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    observacion_tema text DEFAULT ''::text NOT NULL
);

CREATE SEQUENCE codigo_tesis_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE documentos_tesis (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    tesis_id uuid NOT NULL,
    tipo tipo_documento NOT NULL,
    estado estado_documento DEFAULT 'en_desarrollo'::estado_documento NOT NULL,
    version_actual integer DEFAULT 0 NOT NULL,
    avance_aprobado_id uuid
);

CREATE TABLE tesis_tutores (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    tesis_id uuid NOT NULL,
    tutor_id uuid NOT NULL,
    rol rol_tutor NOT NULL
);

CREATE TABLE usuarios (
    id uuid NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    uid_firebase character varying(128),
    correo character varying(255) NOT NULL,
    nombre character varying(200) NOT NULL,
    rol rol_usuario DEFAULT 'universitario'::rol_usuario NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    codigo_estudiante character varying(20),
    area character varying(120),
    ultimo_acceso_en timestamp with time zone,
    debe_cambiar_password boolean DEFAULT false NOT NULL,
    carrera character varying(120),
    mencion character varying(120),
    roles_extra rol_usuario[] DEFAULT '{}'::rol_usuario[] NOT NULL
);

ALTER TABLE ONLY periodos_academicos
    ADD CONSTRAINT pk_periodos_academicos PRIMARY KEY (id);

ALTER TABLE ONLY observaciones_avance
    ADD CONSTRAINT pk_observaciones_avance PRIMARY KEY (id);

ALTER TABLE ONLY materiales_asignacion
    ADD CONSTRAINT pk_materiales_asignacion PRIMARY KEY (id);

ALTER TABLE ONLY asignaciones
    ADD CONSTRAINT pk_asignaciones PRIMARY KEY (id);

ALTER TABLE ONLY registro_auditoria
    ADD CONSTRAINT pk_registro_auditoria PRIMARY KEY (id);

ALTER TABLE ONLY menciones_carrera
    ADD CONSTRAINT pk_menciones_carrera PRIMARY KEY (id);

ALTER TABLE ONLY carreras
    ADD CONSTRAINT pk_carreras PRIMARY KEY (id);

ALTER TABLE ONLY defensas
    ADD CONSTRAINT pk_defensas PRIMARY KEY (id);

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT pk_avances_documento PRIMARY KEY (id);

ALTER TABLE ONLY eventos
    ADD CONSTRAINT pk_eventos PRIMARY KEY (id);

ALTER TABLE ONLY envios_formales
    ADD CONSTRAINT pk_envios_formales PRIMARY KEY (id);

ALTER TABLE ONLY miembros_jurado
    ADD CONSTRAINT pk_miembros_jurado PRIMARY KEY (id);

ALTER TABLE ONLY notificaciones
    ADD CONSTRAINT pk_notificaciones PRIMARY KEY (id);

ALTER TABLE ONLY lineas_investigacion
    ADD CONSTRAINT pk_lineas_investigacion PRIMARY KEY (id);

ALTER TABLE ONLY asesorias_estudiante
    ADD CONSTRAINT pk_asesorias_estudiante PRIMARY KEY (id);

ALTER TABLE ONLY votos_envio
    ADD CONSTRAINT pk_votos_envio PRIMARY KEY (id);

ALTER TABLE ONLY tareas
    ADD CONSTRAINT pk_tareas PRIMARY KEY (id);

ALTER TABLE ONLY tesis
    ADD CONSTRAINT pk_tesis PRIMARY KEY (id);

ALTER TABLE ONLY documentos_tesis
    ADD CONSTRAINT pk_documentos_tesis PRIMARY KEY (id);

ALTER TABLE ONLY tesis_tutores
    ADD CONSTRAINT pk_tesis_tutores PRIMARY KEY (id);

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT pk_usuarios PRIMARY KEY (id);

ALTER TABLE ONLY periodos_academicos
    ADD CONSTRAINT uq_periodos_academicos_codigo UNIQUE (codigo);

ALTER TABLE ONLY menciones_carrera
    ADD CONSTRAINT uq_menciones_carrera_nombre UNIQUE (carrera_id, nombre);

ALTER TABLE ONLY carreras
    ADD CONSTRAINT uq_carreras_nombre UNIQUE (nombre);

ALTER TABLE ONLY defensas
    ADD CONSTRAINT uq_defensas_tesis UNIQUE (tesis_id);

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT uq_avances_documento_version UNIQUE (documento_id, version);

ALTER TABLE ONLY envios_formales
    ADD CONSTRAINT uq_envios_formales_version UNIQUE (documento_id, version);

ALTER TABLE ONLY miembros_jurado
    ADD CONSTRAINT uq_miembros_jurado_jurado UNIQUE (tesis_id, jurado_id);

ALTER TABLE ONLY asesorias_estudiante
    ADD CONSTRAINT uq_asesorias_estudiante_pair UNIQUE (estudiante_id, tutor_id);

ALTER TABLE ONLY votos_envio
    ADD CONSTRAINT uq_votos_envio_actor UNIQUE (envio_id, actor_id);

ALTER TABLE ONLY tareas
    ADD CONSTRAINT uq_tareas_pair UNIQUE (asignacion_id, tesis_id);

ALTER TABLE ONLY tesis
    ADD CONSTRAINT uq_tesis_codigo UNIQUE (codigo);

ALTER TABLE ONLY tesis
    ADD CONSTRAINT uq_tesis_estudiante UNIQUE (estudiante_id);

ALTER TABLE ONLY documentos_tesis
    ADD CONSTRAINT uq_documentos_tesis_stage UNIQUE (tesis_id, tipo);

ALTER TABLE ONLY tesis_tutores
    ADD CONSTRAINT uq_tesis_tutores_pair UNIQUE (tesis_id, tutor_id);

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT uq_usuarios_correo UNIQUE (correo);

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT uq_usuarios_uid_firebase UNIQUE (uid_firebase);

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT uq_usuarios_codigo_estudiante UNIQUE (codigo_estudiante);

CREATE INDEX ix_observaciones_avance_avance ON observaciones_avance USING btree (avance_id);

CREATE INDEX ix_observaciones_avance_documento ON observaciones_avance USING btree (documento_id);

CREATE INDEX ix_materiales_asignacion_asignacion ON materiales_asignacion USING btree (asignacion_id);

CREATE INDEX ix_asignaciones_creador ON asignaciones USING btree (creado_por);

CREATE INDEX ix_registro_auditoria_actor ON registro_auditoria USING btree (actor_id);

CREATE INDEX ix_registro_auditoria_entidad ON registro_auditoria USING btree (entidad, entidad_id);

CREATE INDEX ix_registro_auditoria_tesis ON registro_auditoria USING btree (tesis_id, creado_en);

CREATE INDEX ix_defensas_inicia_en ON defensas USING btree (inicia_en);

CREATE INDEX ix_avances_documento_documento ON avances_documento USING btree (documento_id);

CREATE INDEX ix_eventos_inicia_en ON eventos USING btree (inicia_en);

CREATE INDEX ix_eventos_tesis ON eventos USING btree (tesis_id);

CREATE INDEX ix_envios_formales_documento ON envios_formales USING btree (documento_id);

CREATE INDEX ix_miembros_jurado_jurado ON miembros_jurado USING btree (jurado_id);

CREATE INDEX ix_notificaciones_usuario_creado ON notificaciones USING btree (usuario_id, creado_en DESC);

CREATE INDEX ix_notificaciones_usuario_no_leidas ON notificaciones USING btree (usuario_id) WHERE (leida_en IS NULL);

CREATE INDEX ix_asesorias_estudiante_tutor ON asesorias_estudiante USING btree (tutor_id);

CREATE INDEX ix_votos_envio_envio ON votos_envio USING btree (envio_id);

CREATE INDEX ix_tareas_tesis ON tareas USING btree (tesis_id);

CREATE INDEX ix_tesis_estado ON tesis USING btree (estado);

CREATE INDEX ix_documentos_tesis_tesis ON documentos_tesis USING btree (tesis_id);

CREATE INDEX ix_tesis_tutores_tutor ON tesis_tutores USING btree (tutor_id);

CREATE UNIQUE INDEX uq_asesorias_estudiante_asesor ON asesorias_estudiante USING btree (estudiante_id) WHERE (rol = 'asesor'::rol_tutor);

CREATE UNIQUE INDEX uq_tesis_tutores_asesor ON tesis_tutores USING btree (tesis_id) WHERE (rol = 'asesor'::rol_tutor);

CREATE UNIQUE INDEX ux_periodos_academicos_vigente ON periodos_academicos USING btree (vigente) WHERE vigente;

CREATE UNIQUE INDEX ux_lineas_investigacion_nombre ON lineas_investigacion USING btree (lower(btrim((nombre)::text)));

CREATE TRIGGER trg_registro_auditoria_inmutable BEFORE DELETE OR UPDATE ON registro_auditoria FOR EACH ROW WHEN ((pg_trigger_depth() = 0)) EXECUTE FUNCTION registro_auditoria_inmutable();

ALTER TABLE ONLY observaciones_avance
    ADD CONSTRAINT fk_observaciones_avance_avance FOREIGN KEY (avance_id) REFERENCES avances_documento(id) ON DELETE CASCADE;

ALTER TABLE ONLY observaciones_avance
    ADD CONSTRAINT fk_observaciones_avance_author FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY observaciones_avance
    ADD CONSTRAINT fk_observaciones_avance_documento FOREIGN KEY (documento_id) REFERENCES documentos_tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY observaciones_avance
    ADD CONSTRAINT fk_observaciones_avance_resolver FOREIGN KEY (resuelta_por) REFERENCES usuarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY materiales_asignacion
    ADD CONSTRAINT fk_materiales_asignacion_asignacion FOREIGN KEY (asignacion_id) REFERENCES asignaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY asignaciones
    ADD CONSTRAINT fk_asignaciones_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY registro_auditoria
    ADD CONSTRAINT fk_registro_auditoria_actor FOREIGN KEY (actor_id) REFERENCES usuarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY menciones_carrera
    ADD CONSTRAINT fk_menciones_carrera_carrera FOREIGN KEY (carrera_id) REFERENCES carreras(id) ON DELETE CASCADE;

ALTER TABLE ONLY defensas
    ADD CONSTRAINT fk_defensas_calificada_por FOREIGN KEY (calificada_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY defensas
    ADD CONSTRAINT fk_defensas_scheduler FOREIGN KEY (programada_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY defensas
    ADD CONSTRAINT fk_defensas_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT fk_avances_documento_documento FOREIGN KEY (documento_id) REFERENCES documentos_tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT fk_avances_documento_reviewer FOREIGN KEY (revisado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT fk_avances_documento_tarea FOREIGN KEY (tarea_id) REFERENCES tareas(id) ON DELETE SET NULL;

ALTER TABLE ONLY avances_documento
    ADD CONSTRAINT fk_avances_documento_uploader FOREIGN KEY (subido_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY eventos
    ADD CONSTRAINT fk_eventos_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY eventos
    ADD CONSTRAINT fk_eventos_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY envios_formales
    ADD CONSTRAINT fk_envios_formales_avance FOREIGN KEY (avance_id) REFERENCES avances_documento(id) ON DELETE RESTRICT;

ALTER TABLE ONLY envios_formales
    ADD CONSTRAINT fk_envios_formales_documento FOREIGN KEY (documento_id) REFERENCES documentos_tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY envios_formales
    ADD CONSTRAINT fk_envios_formales_sender FOREIGN KEY (enviado_por) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY miembros_jurado
    ADD CONSTRAINT fk_miembros_jurado_jurado FOREIGN KEY (jurado_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY miembros_jurado
    ADD CONSTRAINT fk_miembros_jurado_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY notificaciones
    ADD CONSTRAINT fk_notificaciones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY asesorias_estudiante
    ADD CONSTRAINT fk_asesorias_estudiante_estudiante FOREIGN KEY (estudiante_id) REFERENCES usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY asesorias_estudiante
    ADD CONSTRAINT fk_asesorias_estudiante_tutor FOREIGN KEY (tutor_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY votos_envio
    ADD CONSTRAINT fk_votos_envio_actor FOREIGN KEY (actor_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY votos_envio
    ADD CONSTRAINT fk_votos_envio_envio FOREIGN KEY (envio_id) REFERENCES envios_formales(id) ON DELETE CASCADE;

ALTER TABLE ONLY tareas
    ADD CONSTRAINT fk_tareas_asignacion FOREIGN KEY (asignacion_id) REFERENCES asignaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY tareas
    ADD CONSTRAINT fk_tareas_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE RESTRICT;

ALTER TABLE ONLY tesis
    ADD CONSTRAINT fk_tesis_estudiante FOREIGN KEY (estudiante_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY documentos_tesis
    ADD CONSTRAINT fk_documentos_tesis_aprobado_avance FOREIGN KEY (avance_aprobado_id) REFERENCES avances_documento(id) ON DELETE SET NULL;

ALTER TABLE ONLY documentos_tesis
    ADD CONSTRAINT fk_documentos_tesis_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY tesis_tutores
    ADD CONSTRAINT fk_tesis_tutores_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE;

ALTER TABLE ONLY tesis_tutores
    ADD CONSTRAINT fk_tesis_tutores_tutor FOREIGN KEY (tutor_id) REFERENCES usuarios(id) ON DELETE RESTRICT;

`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TABLE IF EXISTS tesis_tutores CASCADE;
DROP TABLE IF EXISTS documentos_tesis CASCADE;
DROP TABLE IF EXISTS tesis CASCADE;
DROP TABLE IF EXISTS tareas CASCADE;
DROP TABLE IF EXISTS votos_envio CASCADE;
DROP TABLE IF EXISTS asesorias_estudiante CASCADE;
DROP TABLE IF EXISTS lineas_investigacion CASCADE;
DROP TABLE IF EXISTS notificaciones CASCADE;
DROP TABLE IF EXISTS miembros_jurado CASCADE;
DROP TABLE IF EXISTS envios_formales CASCADE;
DROP TABLE IF EXISTS eventos CASCADE;
DROP TABLE IF EXISTS avances_documento CASCADE;
DROP TABLE IF EXISTS defensas CASCADE;
DROP TABLE IF EXISTS carreras CASCADE;
DROP TABLE IF EXISTS menciones_carrera CASCADE;
DROP TABLE IF EXISTS registro_auditoria CASCADE;
DROP TABLE IF EXISTS asignaciones CASCADE;
DROP TABLE IF EXISTS materiales_asignacion CASCADE;
DROP TABLE IF EXISTS observaciones_avance CASCADE;
DROP TABLE IF EXISTS periodos_academicos CASCADE;
DROP FUNCTION IF EXISTS registro_auditoria_inmutable() CASCADE;
DROP SEQUENCE IF EXISTS codigo_tesis_seq;
DROP TYPE IF EXISTS origen_avance;
DROP TYPE IF EXISTS estado_revision_avance;
DROP TYPE IF EXISTS accion_auditoria;
DROP TYPE IF EXISTS decision_dictamen;
DROP TYPE IF EXISTS modalidad_defensa;
DROP TYPE IF EXISTS resultado_defensa;
DROP TYPE IF EXISTS estado_defensa;
DROP TYPE IF EXISTS estado_documento;
DROP TYPE IF EXISTS tipo_documento;
DROP TYPE IF EXISTS tipo_evento;
DROP TYPE IF EXISTS tipo_observacion;
DROP TYPE IF EXISTS estado_observacion;
DROP TYPE IF EXISTS estado_envio;
DROP TYPE IF EXISTS estado_tarea;
DROP TYPE IF EXISTS modalidad_tesis;
DROP TYPE IF EXISTS estado_tesis;
DROP TYPE IF EXISTS rol_tutor;
DROP TYPE IF EXISTS rol_usuario;
`);
  }
}
