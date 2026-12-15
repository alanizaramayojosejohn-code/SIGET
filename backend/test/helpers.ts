import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { crearApp } from '../src/app.js';
import { ErrorCuentaExistente, AprovisionadorCuentas } from '../src/core/autenticacion/aprovisionador-cuentas.js';
import { VerificadorToken, type TokenVerificado } from '../src/core/autenticacion/verificador-token.js';
import { ErrorNoAutenticado } from '../src/core/http/errores.js';
import { CHECKLIST_PERFIL } from '../src/modules/documentos/checklist-perfil.js';

/** Token simulado: `uid|correo|verificado|nombre` (cualquier otro texto es inválido). */
class VerificadorFalso extends VerificadorToken {
  async verificar(token: string): Promise<TokenVerificado> {
    const [uid, correo, verificado, nombre] = token.split('|');
    if (!uid || !correo) throw new ErrorNoAutenticado('Token inválido o vencido');
    return { uid, correo: correo, correoVerificado: verificado === 'true', nombre: nombre ? decodeURIComponent(nombre) : undefined };
  }
}

/** Cuentas de Firebase simuladas: guarda lo que se crea y las contraseñas, sin tocar Firebase. */
export class AprovisionadorFalso extends AprovisionadorCuentas {
  cuentas = new Map<string, { uid: string; correo: string; password: string; nombre: string }>();
  private next = 1;

  async crearCuenta({ correo, password, nombre }: { correo: string; password: string; nombre: string }) {
    if ([...this.cuentas.values()].some((a) => a.correo === correo)) throw new ErrorCuentaExistente(correo);
    const uid = 'fb-' + this.next++;
    this.cuentas.set(uid, { uid, correo, password, nombre });
    return uid;
  }

  async fijarPassword(uid: string, password: string) {
    const account = this.cuentas.get(uid);
    if (account) account.password = password;
  }

  async eliminarCuenta(uid: string) {
    this.cuentas.delete(uid);
  }
}

export const token = (uid: string, correo: string, verificado = true, nombre = '') =>
  `${uid}|${correo}|${verificado}|${encodeURIComponent(nombre)}`;

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

/**
 * Arranca la app Express real (con PostgreSQL) y expone el `DataSource`, un
 * cliente supertest y las cuentas simuladas. `app.get` sustituye al localizador
 * de providers de Nest para los tests que necesitan la instancia falsa.
 */
export async function crearAppDePrueba() {
  const cuentas = new AprovisionadorFalso();
  const { app: expressApp, db } = await crearApp({
    verificador: new VerificadorFalso(),
    cuentas: cuentas,
  });

  const app = {
    close: async () => {
      await db.destroy();
    },
    get: (tokenRef: unknown): unknown => {
      if (tokenRef === AprovisionadorCuentas) return cuentas;
      throw new Error('Servicio no disponible en el harness de pruebas');
    },
  };

  return { app, db, cuentas, http: () => request(expressApp) };
}

/**
 * Deja el proyecto de la tesis como aprobado por el jurado sin recorrer todo el flujo
 * de documentos. Útil en los tests de defensas, que no prueban esa etapa.
 */
export async function aprobarProyecto(db: DataSource, tesisId: string) {
  await db.query(
    `INSERT INTO "documentos_tesis" ("id", "tesis_id", "tipo", "estado", "version_actual")
     VALUES ($1, $2, 'proyecto', 'aprobado_jurado', 1)`,
    [randomUUID(), tesisId],
  );
}

/**
 * Formulario de evaluación del perfil completo: todo «tiene», salvo lo que se indique en
 * `cambios` (id del componente → valor y sugerencia).
 */
export function checklistPerfil(cambios: Record<string, { valor: 'corregir' | 'no_tiene'; sugerencia: string }> = {}) {
  return CHECKLIST_PERFIL.map((c) => ({
    item: c.id,
    valor: cambios[c.id]?.valor ?? 'tiene',
    sugerencia: cambios[c.id]?.sugerencia ?? '',
  }));
}

/** Vacía las tablas de negocio, los archivos subidos y el contador de códigos de expediente. */
export async function reiniciarBaseDatos(db: DataSource) {
  await db.query('TRUNCATE TABLE "notificaciones", "lineas_investigacion", "periodos_academicos", "defensas", "miembros_jurado", "eventos", "documentos_tesis", "tareas", "asignaciones", "tesis_tutores", "tesis", "usuarios" CASCADE');
  await rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
  await db.query('ALTER SEQUENCE codigo_tesis_seq RESTART WITH 1');
}
