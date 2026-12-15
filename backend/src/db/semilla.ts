/**
 * Semilla de datos para pruebas manuales (30 registros o más por pantalla).
 *
 *   npm run seed                 -> inserta datos en la base de DATABASE_URL
 *   npm run seed -- --firebase   -> además crea las cuentas en Firebase Authentication
 *   npm run seed -- --reset      -> borra primero lo creado por la semilla y lo vuelve a crear
 *
 * Es idempotente: se puede ejecutar varias veces sin duplicar nada. Solo toca filas de la semilla
 * (correos `*.seed@<dominio>` y los catálogos que define aquí); no borra datos reales.
 *
 * Archivos de avances: copia los documentos de `SEED_DOCS_DIR` (por defecto `../../docsPruebas`) a
 * `UPLOADS_DIR/seed/` y genera PDF cortos e ilustrativos para los demás avances.
 */
import 'dotenv/config';
import 'reflect-metadata';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { DataSource, EntityManager } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { cargarConfig } from '../config/entorno.js';
import { ErrorCuentaExistente } from '../core/autenticacion/aprovisionador-cuentas.js';
import { AprovisionadorCuentasFirebase } from '../core/autenticacion/aprovisionador-cuentas-firebase.js';
import { CHECKLIST_PERFIL } from '../modules/documentos/checklist-perfil.js';
import { crearDataSource } from './fuente-datos.js';

/** Contraseña de todas las cuentas de prueba (solo se usa con `--firebase`). */
const PASSWORD = 'Prueba2026!';

type RolSemilla = 'universitario' | 'docente' | 'jurado' | 'administrador';

interface UsuarioSemilla {
  clave: string;
  nombre: string;
  rol: RolSemilla;
  /** Roles adicionales: el usuario elige con cuál ingresar. */
  rolesExtra?: RolSemilla[];
  codigoEstudiante?: string;
  area?: string;
}

// ───────────────────────────── Utilidades ─────────────────────────────

const DIA = 86_400_000;
const dias = (n: number) => new Date(Date.now() + n * DIA);
const hace = (n: number) => dias(-n);
const slug = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
const recortar = (texto: string, max: number) => (texto.length > max ? `${texto.slice(0, max - 1)}…` : texto);

/** Mezcla determinista: la semilla siempre produce los mismos datos. */
function mezclar<T>(lista: T[], semilla = 7): T[] {
  const copia = [...lista];
  let s = semilla;
  for (let i = copia.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

// ───────────────────────────── Usuarios ─────────────────────────────

const usuarios: UsuarioSemilla[] = [
  { clave: 'admin', nombre: 'Administrador de Prueba', rol: 'administrador' },
  { clave: 'marcela.rojas', nombre: 'Marcela Rojas Vargas', rol: 'docente', area: 'Ingeniería de Software' },
  { clave: 'carlos.mamani', nombre: 'Carlos Mamani Quispe', rol: 'docente', area: 'Inteligencia Artificial' },
  { clave: 'patricia.flores', nombre: 'Patricia Flores Condori', rol: 'docente', rolesExtra: ['jurado'], area: 'Redes y Seguridad' },
  { clave: 'hector.quiroga', nombre: 'Héctor Quiroga Mamani', rol: 'docente', area: 'Ingeniería de Software' },
  { clave: 'rosa.alanoca', nombre: 'Rosa Alanoca Choque', rol: 'docente', area: 'Bases de Datos' },
  { clave: 'marco.antezana', nombre: 'Marco Antezana Paredes', rol: 'docente', area: 'Inteligencia Artificial' },
  { clave: 'elena.burgos', nombre: 'Elena Burgos Rivero', rol: 'docente', area: 'Redes y Telecomunicaciones' },
  { clave: 'gustavo.tapia', nombre: 'Gustavo Tapia Zeballos', rol: 'docente', area: 'Seguridad Informática' },
  { clave: 'ricardo.salinas', nombre: 'Ricardo Salinas Peña', rol: 'jurado', area: 'Bases de Datos' },
  { clave: 'lucia.vega', nombre: 'Lucía Vega Torrez', rol: 'jurado', area: 'Ingeniería de Software' },
  { clave: 'fernando.ortiz', nombre: 'Fernando Ortiz Gutiérrez', rol: 'jurado', area: 'Sistemas de Información' },
  { clave: 'silvia.camacho', nombre: 'Silvia Camacho Rocha', rol: 'jurado', area: 'Inteligencia Artificial' },
  { clave: 'oscar.delgadillo', nombre: 'Óscar Delgadillo Ríos', rol: 'jurado', area: 'Redes y Telecomunicaciones' },
  { clave: 'veronica.escalera', nombre: 'Verónica Escalera Nina', rol: 'jurado', area: 'Seguridad Informática' },
  { clave: 'raul.fuentes', nombre: 'Raúl Fuentes Villarroel', rol: 'jurado', area: 'Sistemas de Información' },
  { clave: 'ana.choque', nombre: 'Ana Choque Limachi', rol: 'universitario', codigoEstudiante: '2021-10001' },
  { clave: 'luis.apaza', nombre: 'Luis Apaza Mendoza', rol: 'universitario', codigoEstudiante: '2021-10002' },
  { clave: 'daniela.cruz', nombre: 'Daniela Cruz Villca', rol: 'universitario', codigoEstudiante: '2021-10003' },
  { clave: 'jorge.nina', nombre: 'Jorge Nina Callisaya', rol: 'universitario', codigoEstudiante: '2020-10004' },
  { clave: 'sofia.leon', nombre: 'Sofía León Aguilar', rol: 'universitario', codigoEstudiante: '2020-10005' },
  { clave: 'diego.huanca', nombre: 'Diego Huanca Ramos', rol: 'universitario', codigoEstudiante: '2021-10006' },
  { clave: 'valeria.paz', nombre: 'Valeria Paz Gonzales', rol: 'universitario', codigoEstudiante: '2019-10007' },
  { clave: 'mateo.quispe', nombre: 'Mateo Quispe Tarqui', rol: 'universitario', codigoEstudiante: '2021-10008' },
  // Sin tema todavía: el estudiante lo registra desde su panel (con su asesor reservado, si lo tiene).
  { clave: 'camila.rios', nombre: 'Camila Ríos Salazar', rol: 'universitario', codigoEstudiante: '2022-10009' },
  // Sin asesor: su tema queda aprobado al registrarlo y entrega directo.
  { clave: 'pedro.vargas', nombre: 'Pedro Vargas Lima', rol: 'universitario', codigoEstudiante: '2022-10010' },
];

const DOCENTES = ['marcela.rojas', 'carlos.mamani', 'patricia.flores', 'hector.quiroga', 'rosa.alanoca', 'marco.antezana', 'elena.burgos', 'gustavo.tapia'];
const JURADOS = ['ricardo.salinas', 'lucia.vega', 'fernando.ortiz', 'silvia.camacho', 'oscar.delgadillo', 'veronica.escalera', 'raul.fuentes'];

/** Carrera y mención de los estudiantes de prueba (las del catálogo oficial que crea la migración). */
const carreras: Record<string, [string, string]> = {
  'ana.choque': ['Ingeniería Informática', 'Desarrollo de Software'],
  'luis.apaza': ['Ingeniería de Sistemas', 'Modelamiento y Optimización de Recursos - Procesos'],
  'daniela.cruz': ['Ingeniería Informática', 'Desarrollo de Software'],
  'jorge.nina': ['Ingeniería Informática', 'Telemática'],
  'sofia.leon': ['Ingeniería de Sistemas', 'Gestión de la Información'],
  'diego.huanca': ['Ingeniería Informática', 'Telemática'],
  'valeria.paz': ['Ingeniería de Sistemas', 'Modelamiento y Optimización de Recursos - Procesos'],
  'mateo.quispe': ['Ingeniería de Sistemas', 'Gestión de la Información'],
  'camila.rios': ['Ingeniería Informática', 'Desarrollo de Software'],
  'pedro.vargas': ['Ingeniería de Sistemas', 'Dirección y Gestión de Sistemas Empresariales'],
};
const COMBOS_CARRERA: [string, string][] = [
  ['Ingeniería Informática', 'Desarrollo de Software'],
  ['Ingeniería de Sistemas', 'Gestión de la Información'],
  ['Ingeniería Informática', 'Telemática'],
  ['Ingeniería de Sistemas', 'Dirección y Gestión de Sistemas Empresariales'],
  ['Ingeniería de Sistemas', 'Modelamiento y Optimización de Recursos - Procesos'],
];

const lineas = [
  'Ingeniería de Software', 'Inteligencia Artificial', 'Seguridad Informática', 'Sistemas de Información', 'Redes y Telecomunicaciones',
  'Computación en la Nube', 'Internet de las Cosas', 'Ciencia de Datos', 'Desarrollo Móvil', 'Informática Educativa',
  'Gobierno Electrónico', 'Bioinformática', 'Visión por Computador', 'Ingeniería de Requisitos', 'Calidad de Software',
  'Blockchain', 'Realidad Virtual y Aumentada', 'Sistemas Embebidos', 'Minería de Datos', 'Computación Gráfica',
  'Seguridad en la Nube', 'Automatización de Procesos', 'Telemedicina', 'Agroinformática', 'Sistemas Geoespaciales',
  'Ciudades Inteligentes', 'Ciberseguridad Industrial', 'Análisis de Sentimientos', 'Optimización Combinatoria', 'Interacción Humano-Computador',
];

const periodos = [
  { code: '2023-I', starts: '2023-01-01', ends: '2023-06-30', current: false },
  { code: '2023-II', starts: '2023-07-01', ends: '2023-12-31', current: false },
  { code: '2024-I', starts: '2024-01-01', ends: '2024-06-30', current: false },
  { code: '2024-II', starts: '2024-07-01', ends: '2024-12-31', current: false },
  { code: '2025-I', starts: '2025-01-01', ends: '2025-06-30', current: false },
  { code: '2025-II', starts: '2025-07-01', ends: '2025-12-31', current: false },
  { code: '2026-I', starts: '2026-01-01', ends: '2026-06-30', current: false },
  { code: '2026-II', starts: '2026-07-01', ends: '2026-12-31', current: true },
  { code: '2027-I', starts: '2027-01-01', ends: '2027-06-30', current: false },
];

// ───────────────────────────── Tesis ─────────────────────────────

type Decision = 'aprobado' | 'observado';
type TipoDoc = 'perfil' | 'proyecto';
type TipoDefensa = 'programada' | 'abierta' | 'aprobada' | 'desaprobada';

interface DocSpec {
  estado: string;
  /** Cantidad de avances (versiones) del documento. */
  avances?: number;
  /** Votos del último envío, en el orden de los tres miembros del tribunal. */
  votos?: Decision[];
  /** Hubo un primer envío observado y este es el reenvío. */
  previo?: boolean;
}

interface TesisSemilla {
  estudiante: string;
  titulo: string;
  linea: string;
  modalidad: 'tesis' | 'trabajo_investigacion' | 'suficiencia_profesional';
  estado: string;
  periodo: string;
  asesor?: string;
  coasesor?: string;
  jurado?: [string, string, string];
  descripcion?: string;
  observacionTema?: string;
  /** Estado de cada etapa documental; con avances si ya se envió algo. */
  documentos?: { perfil?: string | DocSpec; proyecto?: string | DocSpec };
  defensa?: TipoDefensa;
}

const tesisBase: TesisSemilla[] = [
  {
    estudiante: 'ana.choque',
    titulo: 'Sistema web de gestión de inventarios para pequeñas farmacias',
    descripcion: 'Aplicación web que controla existencias, vencimientos y ventas de farmacias de barrio, con alertas de reposición.',
    linea: 'Ingeniería de Software',
    modalidad: 'tesis',
    estado: 'propuesta',
    periodo: '2026-II',
    asesor: 'marcela.rojas',
  },
  {
    estudiante: 'luis.apaza',
    titulo: 'Detección de fraude en transacciones móviles mediante aprendizaje automático',
    descripcion: 'Modelo supervisado que clasifica transacciones de billeteras móviles y marca las sospechosas.',
    observacionTema: 'Acota el alcance: indica qué operadores y qué periodo de datos usarás.',
    linea: 'Inteligencia Artificial',
    modalidad: 'tesis',
    estado: 'observada',
    periodo: '2026-II',
    asesor: 'carlos.mamani',
  },
  {
    estudiante: 'daniela.cruz',
    titulo: 'Aplicación móvil para el seguimiento de cultivos andinos',
    descripcion: 'App móvil offline-first para registrar siembra, riego y cosecha de papa y quinua.',
    linea: 'Ingeniería de Software',
    modalidad: 'trabajo_investigacion',
    estado: 'tema_aprobado',
    periodo: '2026-II',
    asesor: 'marcela.rojas',
    documentos: { perfil: 'en_desarrollo' },
  },
  {
    estudiante: 'jorge.nina',
    titulo: 'Modelo de segmentación de red para instituciones educativas',
    descripcion: 'Diseño de VLAN y políticas de acceso para colegios con recursos limitados.',
    linea: 'Redes y Telecomunicaciones',
    modalidad: 'tesis',
    estado: 'en_desarrollo',
    periodo: '2026-I',
    asesor: 'patricia.flores',
    coasesor: 'carlos.mamani',
    jurado: ['ricardo.salinas', 'lucia.vega', 'fernando.ortiz'],
    documentos: { perfil: 'aprobado_jurado', proyecto: 'en_desarrollo' },
  },
  {
    estudiante: 'sofia.leon',
    titulo: 'Plataforma de telemedicina con historial clínico interoperable',
    descripcion: 'Plataforma de consultas remotas que intercambia historiales con el estándar HL7 FHIR.',
    linea: 'Sistemas de Información',
    modalidad: 'tesis',
    estado: 'en_revision',
    periodo: '2026-I',
    asesor: 'marcela.rojas',
    // Perfil aprobado por la asesora: espera que coordinación designe a los tribunales.
    documentos: { perfil: 'en_designacion' },
  },
  {
    estudiante: 'diego.huanca',
    titulo: 'Análisis de vulnerabilidades en aplicaciones web del sector público',
    descripcion: 'Auditoría de seguridad sobre portales institucionales con la metodología OWASP.',
    linea: 'Seguridad Informática',
    modalidad: 'suficiencia_profesional',
    estado: 'jurado',
    periodo: '2026-I',
    asesor: 'patricia.flores',
    jurado: ['ricardo.salinas', 'lucia.vega', 'fernando.ortiz'],
    documentos: { perfil: 'en_revision_jurado' },
  },
  {
    estudiante: 'valeria.paz',
    titulo: 'Chatbot de atención académica basado en procesamiento de lenguaje natural',
    descripcion: 'Asistente conversacional que responde trámites académicos con recuperación de documentos.',
    linea: 'Inteligencia Artificial',
    modalidad: 'tesis',
    estado: 'sustentacion',
    periodo: '2026-I',
    asesor: 'carlos.mamani',
    jurado: ['lucia.vega', 'fernando.ortiz', 'ricardo.salinas'],
    documentos: { perfil: 'aprobado_jurado', proyecto: 'aprobado_jurado' },
    defensa: 'programada',
  },
  {
    estudiante: 'mateo.quispe',
    titulo: 'Optimización de consultas en bases de datos distribuidas',
    descripcion: 'Comparación de estrategias de particionado y índices en PostgreSQL distribuido.',
    linea: 'Sistemas de Información',
    modalidad: 'tesis',
    estado: 'aprobada',
    periodo: '2025-II',
    asesor: 'marcela.rojas',
    jurado: ['ricardo.salinas', 'fernando.ortiz', 'lucia.vega'],
    documentos: { perfil: 'aprobado_jurado', proyecto: 'aprobado_jurado' },
    defensa: 'aprobada',
  },
];

/** Estudiantes adicionales (uno por tesis generada). */
const NOMBRES_GENERADOS = [
  'Alejandro Condori Mamani', 'Brenda Ticona Flores', 'César Colque Mendoza', 'Dayana Torrez Peñaranda', 'Edwin Mollo Cruz',
  'Fabiola Gutiérrez Antezana', 'Gonzalo Vásquez Mallku', 'Helen Copa Quispe', 'Iván Cáceres Rojas', 'Jhoselin Poma Nina',
  'Kevin Zárate Ayllón', 'Lizeth Mayta Condori', 'Marco Rivera Salazar', 'Nataly Huarachi Pinto', 'Omar Villca Lazarte',
  'Paola Chambi Escobar', 'Quintín Cori Ramírez', 'Rocío Aguilar Mejía', 'Sergio Limachi Poma', 'Tatiana Yucra Burgos',
  'Ulises Challco Arce', 'Vanesa Apaza Solíz', 'Wilson Mita Vargas', 'Ximena Cusi Delgado', 'Yerko Alarcón Beltrán',
  'Zulema Ramos Terrazas', 'Adrián Pacheco Ortuño', 'Belén Lupa Montaño', 'Cristian Orosco Rueda', 'Daniel Veizaga Rocha',
  'Estefany Guzmán Soria', 'Franz Mamani Tola', 'Gabriela Sirpa Vera', 'Hugo Choquevillca Paz', 'Ingrid Alanoca Nogales',
  'Joel Blanco Callejas', 'Karen Fernández Ibáñez', 'Leonardo Peredo Sanz', 'Mayra Tarqui Lara', 'Néstor Ugarte Medina',
  'Olga Rodríguez Zeballos', 'Patricio Salas Jiménez', 'Raquel Tola Bautista', 'Saúl Aliaga Rivero', 'Tania Quenta Saavedra',
  'Uriel Cuellar Paredes', 'Vilma Cabrera Ayala', 'Walter Zambrana Ríos', 'Yesica Mendieta Cruz', 'Zacarías Lozano Vera',
  'Ariel Montes Castro', 'Bianca Trujillo Pardo',
];

const IS = 'Ingeniería de Software';
const IA = 'Inteligencia Artificial';
const SI = 'Sistemas de Información';
const SEG = 'Seguridad Informática';
const RED = 'Redes y Telecomunicaciones';
const TEMAS_GENERADOS: [string, string][] = [
  ['Sistema de control de asistencia docente con reconocimiento facial', IA],
  ['Plataforma de comercio electrónico para productores artesanales de Oruro', SI],
  ['Aplicación móvil para el reporte ciudadano de baches y alumbrado', IS],
  ['Sistema de monitoreo de calidad del agua con sensores IoT', RED],
  ['Predicción de deserción universitaria con modelos de clasificación', IA],
  ['Gestión documental con firma digital para una alcaldía municipal', SI],
  ['Sistema de reservas de laboratorios con calendario compartido', IS],
  ['Detección de intrusos en redes universitarias mediante aprendizaje no supervisado', SEG],
  ['Diseño de una red inalámbrica comunitaria para zonas rurales', RED],
  ['Sistema experto para el diagnóstico de plagas en cultivos de quinua', IA],
  ['Plataforma de seguimiento de egresados con analítica de empleabilidad', SI],
  ['Aplicación web de control de flota vehicular con geolocalización', IS],
  ['Auditoría de seguridad de una red de datos hospitalaria', SEG],
  ['Chatbot de orientación vocacional para estudiantes de secundaria', IA],
  ['Sistema de facturación electrónica para microempresas', SI],
  ['Framework de pruebas automatizadas para aplicaciones Vue', IS],
  ['Implementación de una VPN segura para teletrabajo en instituciones públicas', RED],
  ['Reconocimiento de caracteres manuscritos en formularios académicos', IA],
  ['Sistema de gestión de citas médicas para centros de salud', SI],
  ['Aplicación móvil de turismo con realidad aumentada en Oruro', IS],
  ['Análisis forense de dispositivos móviles en investigaciones digitales', SEG],
  ['Balanceo de carga en servidores web mediante contenedores', RED],
  ['Clasificación de imágenes satelitales para el monitoreo de cultivos', IA],
  ['Tablero de indicadores para la gestión de bibliotecas universitarias', SI],
  ['Sistema de votación electrónica para centros de estudiantes', SEG],
  ['Plataforma de tutorías entre pares con emparejamiento automático', IS],
  ['Modelo de cobertura 5G para el centro urbano de Oruro', RED],
  ['Sistema de recomendación de material bibliográfico', IA],
  ['ERP ligero para talleres de mecánica automotriz', SI],
  ['Arquitectura de microservicios para un sistema de pagos universitarios', IS],
  ['Gestión de identidades y accesos para sistemas institucionales', SEG],
  ['Optimización del enrutamiento en redes de sensores inalámbricos', RED],
  ['Análisis de sentimientos en redes sociales sobre servicios públicos', IA],
  ['Sistema de gestión de inventarios para almacenes de abarrotes', SI],
  ['Generador de reportes académicos con arquitectura orientada a eventos', IS],
  ['Evaluación de vulnerabilidades en dispositivos IoT domésticos', SEG],
  ['Monitoreo de la infraestructura de red con herramientas de código abierto', RED],
  ['Asistente virtual para atención de consultas tributarias', IA],
  ['Sistema de trazabilidad para la cadena de producción láctea', SI],
  ['Aplicación de gestión de tareas con sincronización offline', IS],
  ['Cifrado de comunicaciones en aplicaciones de mensajería institucional', SEG],
  ['Simulación de redes definidas por software para laboratorios', RED],
  ['Predicción de la demanda eléctrica con redes neuronales recurrentes', IA],
  ['Sistema de planificación de horarios universitarios', SI],
  ['Plataforma de microcréditos con evaluación de riesgo', IS],
  ['Honeypot para el estudio de ataques a servicios web', SEG],
  ['Diseño de una red de fibra óptica para un campus universitario', RED],
  ['Detección de enfermedades en hojas de papa con visión por computador', IA],
  ['Sistema de información geográfica para el catastro municipal', SI],
  ['Editor colaborativo de documentos en tiempo real', IS],
  ['Plan de continuidad de negocio para centros de datos pequeños', SEG],
  ['Aplicación para la gestión de residuos sólidos urbanos', IS],
];

type Fase =
  | 'propuesta' | 'observada' | 'tema' | 'desarrollo' | 'revision_perfil' | 'revision_proyecto'
  | 'jurado_perfil' | 'jurado_observado' | 'jurado_proyecto'
  | 'sust_programada' | 'sust_abierta' | 'aprobada' | 'desaprobada' | 'archivada';

const FASES: [Fase, number][] = [
  ['propuesta', 4], ['observada', 2], ['tema', 2], ['desarrollo', 7], ['revision_perfil', 3], ['revision_proyecto', 2],
  ['jurado_perfil', 1], ['jurado_observado', 1], ['jurado_proyecto', 1],
  ['sust_programada', 9], ['sust_abierta', 8], ['aprobada', 9], ['desaprobada', 2], ['archivada', 1],
];

const OBSERVACIONES_TEMA = [
  'Delimita el alcance: indica la institución y el periodo que cubrirá el estudio.',
  'El título es muy amplio; precisa qué se va a construir y para quién.',
  'Falta justificar la novedad frente a soluciones existentes.',
];

const juradoDe = (i: number): [string, string, string] => [JURADOS[i % 7]!, JURADOS[(i + 2) % 7]!, JURADOS[(i + 4) % 7]!];

function generarTesis(): { usuarios: UsuarioSemilla[]; tesis: TesisSemilla[] } {
  const generadosU: UsuarioSemilla[] = [];
  const generadasT: TesisSemilla[] = [];
  const fases = mezclar(FASES.flatMap(([fase, n]) => Array<Fase>(n).fill(fase)));
  if (fases.length !== NOMBRES_GENERADOS.length || fases.length !== TEMAS_GENERADOS.length) {
    throw new Error(`La semilla está desbalanceada: ${fases.length} fases, ${NOMBRES_GENERADOS.length} nombres, ${TEMAS_GENERADOS.length} temas`);
  }
  const claves = new Set<string>();
  fases.forEach((fase, i) => {
    const nombre = NOMBRES_GENERADOS[i]!;
    const partes = nombre.split(' ');
    const key = `${slug(partes[0]!)}.${slug(partes[1]!)}`;
    if (claves.has(key) || usuarios.some((u) => u.clave === key)) throw new Error(`Clave duplicada en la semilla: ${key}`);
    claves.add(key);
    const [titulo, linea] = TEMAS_GENERADOS[i]!;
    generadosU.push({ clave: key, nombre: nombre, rol: 'universitario', codigoEstudiante: `${2019 + (i % 4)}-${10011 + i}` });
    carreras[key] = COMBOS_CARRERA[i % COMBOS_CARRERA.length]!;

    const t: TesisSemilla = {
      estudiante: key,
      titulo,
      linea,
      modalidad: (['tesis', 'tesis', 'trabajo_investigacion', 'suficiencia_profesional'] as const)[i % 4]!,
      descripcion: `Estudio aplicado en el área de ${linea.toLowerCase()}, validado con un caso real de la región.`,
      estado: 'propuesta',
      periodo: (['2026-II', '2026-I', '2025-II'] as const)[i % 3]!,
      asesor: DOCENTES[i % DOCENTES.length]!,
      coasesor: i % 5 === 0 ? DOCENTES[(i + 3) % DOCENTES.length]! : undefined,
    };
    const conJurado = () => (t.jurado = juradoDe(i));
    const todos: Decision[] = ['aprobado', 'aprobado', 'aprobado'];
    switch (fase) {
      case 'propuesta':
        break;
      case 'observada':
        t.estado = 'observada';
        t.observacionTema = OBSERVACIONES_TEMA[i % OBSERVACIONES_TEMA.length];
        break;
      case 'tema':
        t.estado = 'tema_aprobado';
        t.documentos = { perfil: { estado: 'en_desarrollo', avances: i % 3 } };
        break;
      case 'desarrollo':
        t.estado = 'en_desarrollo';
        conJurado();
        t.documentos = {
          perfil: { estado: 'aprobado_jurado', avances: i % 2 === 0 ? 2 : 1, previo: i % 2 === 0, votos: todos },
          proyecto: { estado: 'en_desarrollo', avances: 1 + (i % 3) },
        };
        break;
      case 'revision_perfil':
        t.estado = 'en_revision';
        t.documentos = { perfil: { estado: 'en_designacion', avances: 1 + (i % 2) } };
        break;
      case 'revision_proyecto':
        t.estado = 'jurado';
        conJurado();
        t.documentos = {
          perfil: { estado: 'aprobado_jurado', avances: 1, votos: todos },
          proyecto: { estado: 'en_revision_jurado', avances: 2, votos: [] },
        };
        break;
      case 'jurado_perfil':
        t.estado = 'jurado';
        conJurado();
        t.documentos = { perfil: { estado: 'en_revision_jurado', avances: 1, votos: ['aprobado', 'aprobado'] } };
        break;
      case 'jurado_observado':
        t.estado = 'jurado';
        conJurado();
        t.documentos = { perfil: { estado: 'observado_jurado', avances: 1, votos: ['observado', 'aprobado', 'observado'] } };
        break;
      case 'jurado_proyecto':
        t.estado = 'jurado';
        conJurado();
        t.documentos = {
          perfil: { estado: 'aprobado_jurado', avances: 1, votos: todos },
          proyecto: { estado: 'en_revision_jurado', avances: 2, previo: true, votos: ['aprobado'] },
        };
        break;
      case 'sust_programada':
      case 'sust_abierta':
      case 'aprobada':
      case 'desaprobada':
        t.estado = fase === 'sust_programada' || fase === 'sust_abierta' ? 'sustentacion' : fase;
        conJurado();
        t.documentos = {
          perfil: { estado: 'aprobado_jurado', avances: 1 + (i % 2), previo: i % 3 === 0, votos: todos },
          proyecto: { estado: 'aprobado_jurado', avances: 2 + (i % 2), previo: i % 4 === 0, votos: todos },
        };
        t.defensa = fase === 'sust_programada' ? 'programada' : fase === 'sust_abierta' ? 'abierta' : fase;
        break;
      case 'archivada':
        t.estado = 'archivada';
        t.periodo = '2025-II';
        break;
    }
    generadasT.push(t);
  });
  return { usuarios: generadosU, tesis: generadasT };
}

const generado = generarTesis();
const todosUsuarios = [...usuarios, ...generado.usuarios];
const todasTesis = [...tesisBase, ...generado.tesis];

// ───────────────────────────── Archivos de avances ─────────────────────────────

const MIME_PDF = 'application/pdf';
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface ArchivoSemilla {
  /** Clave de almacenamiento (relativa a `UPLOADS_DIR`). */
  clave: string;
  /** Nombre que ve el usuario. */
  nombre: string;
  mime: string;
  tamano: number;
}

interface Archivos {
  perfil: ArchivoSemilla[];
  proyecto: ArchivoSemilla[];
  borradores: ArchivoSemilla[];
}

const BORRADORES: { nombre: string; clave: string; titulo: string; texto: string[] }[] = [
  {
    nombre: 'Avance 1 - Antecedentes y planteamiento del problema.pdf',
    clave: 'avance-1.pdf',
    titulo: 'Avance 1: Antecedentes y planteamiento del problema',
    texto: [
      'En la región existen pocas soluciones informáticas adaptadas a la realidad local.',
      'Los trabajos previos revisados se centran en entornos con mayor infraestructura.',
      'Problema: los procesos actuales son manuales, lentos y propensos a errores.',
      'Pregunta de investigación: ¿cómo reducir el tiempo de atención sin elevar el costo?',
      'Se propone un prototipo evaluado con usuarios reales de la institución.',
    ],
  },
  {
    nombre: 'Avance 2 - Objetivos y justificación.pdf',
    clave: 'avance-2.pdf',
    titulo: 'Avance 2: Objetivos y justificación',
    texto: [
      'Objetivo general: desarrollar y validar una solución que automatice el proceso descrito.',
      'Objetivo específico 1: relevar los requisitos con los usuarios clave.',
      'Objetivo específico 2: diseñar e implementar un prototipo funcional.',
      'Objetivo específico 3: evaluar la usabilidad y el rendimiento del prototipo.',
      'Justificación técnica, económica y social: ahorro de tiempo y mejor trazabilidad.',
    ],
  },
  {
    nombre: 'Avance 3 - Marco teórico.pdf',
    clave: 'avance-3.pdf',
    titulo: 'Avance 3: Marco teórico',
    texto: [
      'Se revisan los conceptos de arquitectura de software, bases de datos y seguridad.',
      'Se comparan tres enfoques de la literatura según costo, escalabilidad y mantenimiento.',
      'Se adopta un enfoque iterativo con entregas cortas y validación continua.',
      'Referencias consultadas: 14 artículos y 3 libros (pendiente de formato APA).',
    ],
  },
  {
    nombre: 'Avance 4 - Metodología de la investigación.pdf',
    clave: 'avance-4.pdf',
    titulo: 'Avance 4: Metodología de la investigación',
    texto: [
      'Tipo de investigación: aplicada, con enfoque mixto.',
      'Población: usuarios de la institución; muestra por conveniencia de 30 personas.',
      'Técnicas: entrevistas, observación y cuestionario de usabilidad (SUS).',
      'Procedimiento: levantamiento, diseño, construcción, pruebas y ajustes.',
    ],
  },
  {
    nombre: 'Avance 5 - Diseño de la solución.pdf',
    clave: 'avance-5.pdf',
    titulo: 'Avance 5: Diseño de la solución',
    texto: [
      'Arquitectura en tres capas: interfaz web, servicio de aplicación y base de datos.',
      'Se definen los casos de uso principales y el modelo entidad-relación inicial.',
      'Se prevé autenticación institucional y registro de auditoría de cambios.',
      'Pendiente: diagramas de secuencia y plan de pruebas.',
    ],
  },
  {
    nombre: 'Avance 6 - Cronograma y bibliografía.pdf',
    clave: 'avance-6.pdf',
    titulo: 'Avance 6: Cronograma y bibliografía',
    texto: [
      'Cronograma de 16 semanas dividido en cuatro etapas con hitos quincenales.',
      'Semanas 1-4: requisitos. Semanas 5-9: construcción. Semanas 10-13: pruebas.',
      'Semanas 14-16: ajustes, redacción final y preparación de la defensa.',
      'Bibliografía preliminar: 17 referencias organizadas por capítulo.',
    ],
  },
];

/** PDF mínimo de una página (solo texto, codificación latin1) para usar como documento ilustrativo. */
function pdfSimple(titulo: string, lineas: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const envolver = (texto: string) => {
    const palabras = texto.split(' ');
    const salida: string[] = [];
    let actual = '';
    for (const p of palabras) {
      if ((actual + ' ' + p).trim().length > 88) {
        salida.push(actual);
        actual = p;
      } else actual = (actual + ' ' + p).trim();
    }
    if (actual) salida.push(actual);
    return salida;
  };
  const cuerpo = [...lineas, '', 'Documento ilustrativo generado por la semilla de datos de pruebas.'].flatMap((l) => (l ? envolver(l) : ['']));
  const flujo = [
    'BT',
    '/F1 16 Tf',
    '18 TL',
    '72 770 Td',
    `(${esc(titulo)}) Tj`,
    'T*',
    '/F1 11 Tf',
    '16 TL',
    'T*',
    ...cuerpo.flatMap((l) => [`(${esc(l)}) Tj`, 'T*']),
    'ET',
  ].join('\n');
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(flujo, 'latin1')} >>\nstream\n${flujo}\nendstream`,
  ];
  let salida = '%PDF-1.4\n';
  const desplazamientos: number[] = [];
  objetos.forEach((o, i) => {
    desplazamientos.push(Buffer.byteLength(salida, 'latin1'));
    salida += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(salida, 'latin1');
  salida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  salida += desplazamientos.map((d) => `${String(d).padStart(10, '0')} 00000 n \n`).join('');
  salida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(salida, 'latin1');
}

async function prepararArchivos(uploadsDir: string): Promise<Archivos> {
  const destino = join(resolve(uploadsDir), 'seed');
  await mkdir(destino, { recursive: true });
  const origen = resolve(process.env.SEED_DOCS_DIR ?? '../../docsPruebas');
  const archivos: Archivos = { perfil: [], proyecto: [], borradores: [] };

  const reales: [TipoDoc, string, string, string][] = [
    ['perfil', 'Perfil.pdf', 'perfil.pdf', MIME_PDF],
    ['perfil', 'Perfil.docx', 'perfil.docx', MIME_DOCX],
    ['proyecto', 'Perfil Proyecto.pdf', 'proyecto.pdf', MIME_PDF],
    ['proyecto', 'Perfil Proyecto.docx', 'proyecto.docx', MIME_DOCX],
  ];
  for (const [tipo, nombre, salida, mime] of reales) {
    const desde = join(origen, nombre);
    if (!existsSync(desde)) continue;
    const hasta = join(destino, salida);
    if (!existsSync(hasta)) await copyFile(desde, hasta);
    archivos[tipo].push({ clave: `seed/${salida}`, nombre, mime, tamano: (await stat(hasta)).size });
  }

  for (const b of BORRADORES) {
    const hasta = join(destino, b.clave);
    if (!existsSync(hasta)) await writeFile(hasta, pdfSimple(b.titulo, b.texto));
    archivos.borradores.push({ clave: `seed/${b.clave}`, nombre: b.nombre, mime: MIME_PDF, tamano: (await stat(hasta)).size });
  }
  // Sin documentos reales, el perfil y el proyecto usan los PDF generados.
  if (!archivos.perfil.length) archivos.perfil.push(archivos.borradores[0]!, archivos.borradores[1]!);
  if (!archivos.proyecto.length) archivos.proyecto.push(archivos.borradores[2]!, archivos.borradores[3]!);
  else console.log(`Documentos de prueba tomados de ${origen}`);
  return archivos;
}

// ───────────────────────────── Programa principal ─────────────────────────────

type Ids = Map<string, string>;

async function main() {
  const args = new Set(process.argv.slice(2));
  const config = cargarConfig();
  const dominio = config.INSTITUTIONAL_EMAIL_DOMAIN;
  const correo = (key: string) => `${key}.seed@${dominio}`;
  const emails = todosUsuarios.map((u) => correo(u.clave));

  if (config.isProduction) throw new Error('La semilla no se ejecuta con NODE_ENV=production');

  const archivos = await prepararArchivos(config.UPLOADS_DIR);
  const ds: DataSource = await crearDataSource(config);
  try {
    if (args.has('--reset')) await borrar(ds, emails);
    await sembrar(ds, correo, archivos);
    if (args.has('--firebase')) await crearCuentas(ds, config, emails);
    resumen(correo, args.has('--firebase'));
  } finally {
    await ds.destroy();
  }
}

/** Borra lo sembrado. El orden respeta las claves foráneas (`RESTRICT`). */
async function borrar(ds: DataSource, emails: string[]) {
  await ds.transaction(async (m) => {
    const ids = `(SELECT id FROM usuarios WHERE correo = ANY($1))`;
    const tesisIds = `(SELECT id FROM tesis WHERE estudiante_id IN ${ids})`;
    const asignaciones = `(SELECT id FROM asignaciones WHERE creado_por IN ${ids})`;
    await m.query(`DELETE FROM eventos WHERE creado_por IN ${ids} OR tesis_id IN ${tesisIds}`, [emails]);
    await m.query(`DELETE FROM asignaciones WHERE id IN ${asignaciones}`, [emails]);
    await m.query(`DELETE FROM tesis WHERE id IN ${tesisIds}`, [emails]);
    await m.query(`DELETE FROM asesorias_estudiante WHERE estudiante_id IN ${ids} OR tutor_id IN ${ids}`, [emails]);
    await m.query(`DELETE FROM usuarios WHERE correo = ANY($1)`, [emails]);
    // El historial es de solo inserción: se desactiva el bloqueo solo para quitar las filas de la semilla.
    await m.query(`ALTER TABLE registro_auditoria DISABLE TRIGGER trg_registro_auditoria_inmutable`);
    await m.query(`DELETE FROM registro_auditoria WHERE cambios @> '{"semilla": {"hasta": true}}'`);
    await m.query(`ALTER TABLE registro_auditoria ENABLE TRIGGER trg_registro_auditoria_inmutable`);
  });
  console.log('Datos anteriores de la semilla eliminados');
}

async function sembrar(ds: DataSource, correo: (key: string) => string, archivos: Archivos) {
  await ds.transaction(async (m) => {
    await sembrarCatalogos(m);
    const id = await sembrarUsuarios(m, correo);
    const tesisId = await sembrarTesis(m, id);
    await sembrarDocumentos(m, id, tesisId, archivos);
    await sembrarDefensas(m, id, tesisId);
    await sembrarAsignaciones(m, id, tesisId);
    await sembrarCronograma(m, id, tesisId);
    await sembrarNotificaciones(m, id, tesisId);
    await sembrarAuditoria(m, id, tesisId);
    await repararArchivosAntiguos(m, archivos);
  });
  console.log('Semilla insertada');
}

async function sembrarCatalogos(m: EntityManager) {
  for (const nombre of lineas) {
    await m.query(
      `INSERT INTO lineas_investigacion (id, nombre) SELECT $1::uuid, $2::varchar
       WHERE NOT EXISTS (SELECT 1 FROM lineas_investigacion WHERE lower(btrim(nombre)) = lower(btrim($2::varchar)))`,
      [uuidv7(), nombre],
    );
  }
  const hayVigente = (await m.query(`SELECT 1 FROM periodos_academicos WHERE vigente`)).length > 0;
  for (const p of periodos) {
    await m.query(
      `INSERT INTO periodos_academicos (id, codigo, inicia_en, termina_en, vigente) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (codigo) DO NOTHING`,
      [uuidv7(), p.code, p.starts, p.ends, p.current && !hayVigente],
    );
  }
}

/** Usuarios (sin firebase_uid: quedan pre-registrados y se enlazan en el primer ingreso). */
async function sembrarUsuarios(m: EntityManager, correo: (key: string) => string): Promise<Ids> {
  const id: Ids = new Map();
  for (const u of todosUsuarios) {
    const [fila] = await m.query(
      `INSERT INTO usuarios (id, correo, nombre, rol, roles_extra, codigo_estudiante, area, carrera, mencion, activo, debe_cambiar_password)
       VALUES ($1,$2,$3,$4,$9::rol_usuario[],$5,$6,$7,$8,true,false)
       ON CONFLICT (correo) DO UPDATE SET nombre = EXCLUDED.nombre, roles_extra = EXCLUDED.roles_extra, carrera = EXCLUDED.carrera, mencion = EXCLUDED.mencion
       RETURNING id`,
      [uuidv7(), correo(u.clave), u.nombre, u.rol, u.codigoEstudiante ?? null, u.area ?? null, carreras[u.clave]?.[0] ?? null, carreras[u.clave]?.[1] ?? null, u.rolesExtra ?? []],
    );
    id.set(u.clave, fila.id);
  }
  // Camila aún no registra su tema: su asesor ya está reservado y pasará a su proyecto al registrarlo.
  await m.query(
    `INSERT INTO asesorias_estudiante (id, estudiante_id, tutor_id, rol) VALUES ($1,$2,$3,'asesor') ON CONFLICT DO NOTHING`,
    [uuidv7(), id.get('camila.rios')!, id.get('carlos.mamani')!],
  );
  return id;
}

/** Tesis, tutores, jurado y asesorías. */
async function sembrarTesis(m: EntityManager, id: Ids): Promise<Ids> {
  const tesisId: Ids = new Map();
  for (const [i, t] of todasTesis.entries()) {
    const estudiante = id.get(t.estudiante)!;
    const existente = await m.query(`SELECT id FROM tesis WHERE estudiante_id = $1`, [estudiante]);
    if (existente.length) {
      tesisId.set(t.estudiante, existente[0].id);
      continue;
    }
    const [{ n }] = await m.query(`SELECT nextval('codigo_tesis_seq') AS n`);
    const nuevo = uuidv7();
    await m.query(
      `INSERT INTO tesis (id, codigo, titulo, descripcion, observacion_tema, linea, modalidad, estado, periodo, estudiante_id, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [nuevo, `EXP-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`, t.titulo, t.descripcion ?? '', t.observacionTema ?? '', t.linea, t.modalidad, t.estado, t.periodo, estudiante, hace(40 + ((i * 7) % 60))],
    );
    tesisId.set(t.estudiante, nuevo);

    for (const [clave, rol] of [[t.asesor, 'asesor'], [t.coasesor, 'coasesor']] as const) {
      if (!clave) continue;
      await m.query(`INSERT INTO tesis_tutores (id, tesis_id, tutor_id, rol) VALUES ($1,$2,$3,$4)`, [uuidv7(), nuevo, id.get(clave)!, rol]);
      await m.query(
        `INSERT INTO asesorias_estudiante (id, estudiante_id, tutor_id, rol) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [uuidv7(), estudiante, id.get(clave)!, rol],
      );
    }
    if (t.jurado) {
      for (const clave of t.jurado) {
        await m.query(`INSERT INTO miembros_jurado (id, tesis_id, jurado_id) VALUES ($1,$2,$3)`, [uuidv7(), nuevo, id.get(clave)!]);
      }
    }
  }
  return tesisId;
}

// ───────────────────────────── Documentos, avances y votos ─────────────────────────────

const ESTADOS_FIJOS = ['en_designacion', 'en_revision_jurado', 'aprobado_jurado', 'observado_jurado'];
const ESTADO_ENVIO: Record<string, string> = {
  en_designacion: 'en_designacion',
  en_revision_jurado: 'en_revision_jurado',
  aprobado_jurado: 'aprobado',
  observado_jurado: 'observado',
};
const SUGERENCIAS = [
  'Redactar con mayor precisión y agregar las referencias que respaldan lo afirmado.',
  'Completar este apartado con datos del caso de estudio.',
  'Alinear el contenido con el objetivo general planteado.',
  'Detallar el alcance y las restricciones del trabajo.',
  'Incluir fuentes actualizadas (de los últimos cinco años).',
];
const COMENTARIOS_OBSERVADO = [
  'Corrige los puntos señalados en el formulario y vuelve a enviar el documento.',
  'El planteamiento no es consistente con los objetivos; revísalo con tu asesor.',
  'Falta sustento bibliográfico en varios apartados.',
];
const OBSERVACIONES_TUTOR = [
  'Falta justificar la elección de la metodología.',
  'Revisa la redacción del planteamiento del problema: mezcla causas y efectos.',
  'Agrega las referencias bibliográficas en formato APA.',
  'El cronograma no incluye la etapa de validación con usuarios.',
];

/** Formulario de evaluación del perfil: todo «tiene», salvo unos ítems según la decisión. */
function checklistPara(decision: Decision, variante: number) {
  const marcados = decision === 'observado' ? 4 : variante % 3 === 0 ? 1 : 0;
  const inicio = (variante * 5) % CHECKLIST_PERFIL.length;
  const afectados = new Set(Array.from({ length: marcados }, (_, j) => (inicio + j * 3) % CHECKLIST_PERFIL.length));
  return CHECKLIST_PERFIL.map((item, idx) => {
    if (!afectados.has(idx)) return { item: item.id, valor: 'tiene', sugerencia: '' };
    const corregir = idx % 2 === 0 || item.opcional;
    return { item: item.id, valor: corregir ? 'corregir' : 'no_tiene', sugerencia: SUGERENCIAS[(idx + variante) % SUGERENCIAS.length]! };
  });
}

interface ContextoDoc {
  m: EntityManager;
  id: Ids;
  archivos: Archivos;
}

async function sembrarDocumentos(m: EntityManager, id: Ids, tesisId: Ids, archivos: Archivos) {
  const ctx: ContextoDoc = { m, id, archivos };
  for (const [i, t] of todasTesis.entries()) {
    if (!t.documentos) continue;
    const tid = tesisId.get(t.estudiante)!;
    if ((await m.query(`SELECT 1 FROM documentos_tesis WHERE tesis_id = $1`, [tid])).length) continue;
    for (const tipo of ['perfil', 'proyecto'] as const) {
      const bruto = t.documentos[tipo];
      if (!bruto) continue;
      await sembrarDocumento(ctx, t, tid, tipo, typeof bruto === 'string' ? { estado: bruto } : bruto, i);
    }
  }
}

async function sembrarDocumento(ctx: ContextoDoc, t: TesisSemilla, tid: string, tipo: TipoDoc, spec: DocSpec, i: number) {
  const { m, id, archivos } = ctx;
  const estado = spec.estado;
  const fijada = ESTADOS_FIJOS.includes(estado);
  let n = spec.avances ?? (estado === 'en_desarrollo' ? 0 : 1);
  if (fijada) n = Math.max(n, spec.previo ? 2 : 1);
  const votos: Decision[] =
    spec.votos ??
    (estado === 'aprobado_jurado' ? ['aprobado', 'aprobado', 'aprobado']
      : estado === 'en_revision_jurado' ? ['aprobado']
      : estado === 'observado_jurado' ? ['observado', 'aprobado', 'observado']
      : []);

  const base = 25 + ((i * 7) % 50);
  const edadAvance = (k: number) => Math.max(2, base - (k - 1) * Math.floor(base / (n + 2)) + (tipo === 'proyecto' ? -3 : 0));
  const docId = uuidv7();
  await m.query(
    `INSERT INTO documentos_tesis (id, tesis_id, tipo, estado, version_actual, creado_en) VALUES ($1,$2,$3,$4,$5,$6)`,
    [docId, tid, tipo, estado, n, hace(edadAvance(1) + 1)],
  );

  const estudiante = id.get(t.estudiante)!;
  const asesor = t.asesor ? id.get(t.asesor)! : null;
  const avanceIds: string[] = [];
  for (let k = 1; k <= n; k++) {
    const ultimo = k === n;
    const archivo = fijada && ultimo ? archivos[tipo][i % archivos[tipo].length]! : archivos.borradores[(i + k) % archivos.borradores.length]!;
    const reenviado = fijada && !!spec.previo && k === n - 1;
    const revision = !asesor
      ? 'pendiente'
      : !ultimo && !reenviado
        ? 'observado'
        : fijada
          ? 'revisado'
          : (['pendiente', 'revisado', 'pendiente'] as const)[i % 3]!;
    const avanceId = uuidv7();
    avanceIds.push(avanceId);
    const edad = edadAvance(k);
    await m.query(
      `INSERT INTO avances_documento
         (id, documento_id, version, nombre_original, clave_almacenamiento, tipo_mime, tamano_bytes, comentario, origen, subido_por, estado_revision, revisado_por, revisado_en, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'libre',$9,$10,$11,$12,$13)`,
      [
        avanceId, docId, k, archivo.nombre, archivo.clave, archivo.mime, archivo.tamano,
        k === 1 ? `Primera versión del ${tipo}.` : `Versión ${k}: incorpora las correcciones del asesor.`,
        estudiante, revision, revision === 'pendiente' ? null : asesor, revision === 'pendiente' ? null : hace(Math.max(0.5, edad - 1)), hace(edad),
      ],
    );
    if (revision === 'observado' && asesor) {
      for (let o = 0; o < 1 + ((i + k) % 2); o++) {
        const atendida = k < n;
        await m.query(
          `INSERT INTO observaciones_avance (id, avance_id, documento_id, autor_id, detalle, tipo, bloqueante, estado, respuesta, respondida_en, creado_en)
           VALUES ($1,$2,$3,$4,$5,'general',true,$6,$7,$8,$9)`,
          [
            uuidv7(), avanceId, docId, asesor, OBSERVACIONES_TUTOR[(i + k + o) % OBSERVACIONES_TUTOR.length],
            atendida ? 'atendida' : 'abierta', atendida ? 'Corregido en la siguiente versión.' : '', atendida ? hace(Math.max(0.5, edad - 2)) : null, hace(Math.max(0.5, edad - 1)),
          ],
        );
      }
    }
  }
  if (!fijada) return;

  // Los avances enviados formalmente quedan como envíos de la etapa (el primero puede estar observado).
  await m.query(`UPDATE documentos_tesis SET avance_aprobado_id = $1 WHERE id = $2`, [avanceIds[n - 1], docId]);
  const envios: { avance: number; estado: string; votos: Decision[] }[] = [];
  if (spec.previo) envios.push({ avance: n - 2, estado: 'observado', votos: ['aprobado', 'observado', 'aprobado'] });
  envios.push({ avance: n - 1, estado: ESTADO_ENVIO[estado]!, votos });
  for (const [e, envio] of envios.entries()) {
    const envioId = uuidv7();
    const edadEnvio = Math.max(1, edadAvance(envio.avance + 1) - 1);
    await m.query(
      `INSERT INTO envios_formales (id, documento_id, version, avance_id, estado, enviado_por, creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [envioId, docId, e + 1, avanceIds[envio.avance], envio.estado, estudiante, hace(edadEnvio)],
    );
    if (!t.jurado) continue;
    const votantes = t.jurado;
    for (const [v, decision] of envio.votos.entries()) {
      await m.query(
        `INSERT INTO votos_envio (id, envio_id, decision, comentario, actor_id, checklist, creado_en)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
        [
          uuidv7(), envioId, decision,
          decision === 'observado' ? COMENTARIOS_OBSERVADO[(i + v) % COMENTARIOS_OBSERVADO.length] : '',
          id.get(votantes[v]!)!,
          tipo === 'perfil' ? JSON.stringify(checklistPara(decision, i + v)) : null,
          hace(Math.max(0.2, edadEnvio - 1 - v * 0.3)),
        ],
      );
    }
  }
}

/** Las versiones anteriores de la semilla apuntaban a archivos inexistentes: se enlazan a los de prueba. */
async function repararArchivosAntiguos(m: EntityManager, archivos: Archivos) {
  for (const tipo of ['perfil', 'proyecto'] as const) {
    const a = archivos[tipo].find((f) => f.mime === MIME_PDF) ?? archivos[tipo][0]!;
    await m.query(
      `UPDATE avances_documento SET clave_almacenamiento = $1, nombre_original = $2, tipo_mime = $3, tamano_bytes = $4
        WHERE clave_almacenamiento ~ $5`,
      [a.clave, a.nombre, a.mime, a.tamano, `^seed/${tipo}-.+\\.pdf$`],
    );
  }
}

// ───────────────────────────── Defensas ─────────────────────────────

const OBSERVACIONES_DEFENSA = [
  'Buena exposición y dominio del tema.',
  'Debe profundizar en las pruebas de validación.',
  'Respondió con seguridad a las preguntas del tribunal.',
  'La presentación fue clara, pero excedió el tiempo asignado.',
  '',
];

async function sembrarDefensas(m: EntityManager, id: Ids, tesisId: Ids) {
  const redondear1 = (x: number) => Math.round(x * 10) / 10;
  for (const [i, t] of todasTesis.entries()) {
    if (!t.defensa || !t.jurado) continue;
    const tid = tesisId.get(t.estudiante)!;
    if ((await m.query(`SELECT 1 FROM defensas WHERE tesis_id = $1`, [tid])).length) continue;
    const calificador = id.get(t.jurado[i % 3]!)!;
    const virtual = i % 3 === 0;
    const lugar = virtual ? 'Videollamada (el enlace se envía por correo)' : (['Sala de Grados', 'Auditorio de la Facultad', 'Aula 204'] as const)[i % 3]!;

    let inicia: Date;
    let estado: 'programada' | 'realizada' = 'realizada';
    let final: number | null = null;
    switch (t.defensa) {
      case 'programada':
        estado = 'programada';
        // Una de cada nueve ya pasó y espera que alguien la marque como realizada.
        inicia = i % 9 === 0 ? dias(-1) : dias(1 + ((i * 3) % 35));
        break;
      case 'abierta':
        // Realizada, pero el tribunal aún no registra la calificación final.
        inicia = hace(1 + (i % 10));
        break;
      case 'aprobada':
        inicia = hace(8 + ((i * 2) % 80));
        final = redondear1(55 + ((i * 7) % 45) + (i % 2 ? 0.5 : 0));
        break;
      default:
        inicia = hace(8 + ((i * 2) % 80));
        final = redondear1(30 + ((i * 3) % 20) + (i % 2 ? 0.5 : 0));
    }
    const cerrada = final !== null;
    await m.query(
      `INSERT INTO defensas (id, tesis_id, inicia_en, modalidad, lugar, anotacion, estado, realizada_en, programada_por, cerrada_en, nota_final, resultado, observaciones_finales, calificada_por, cantidad_reprogramaciones, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        uuidv7(), tid, inicia, virtual ? 'virtual' : 'presencial', lugar,
        i % 4 === 0 ? 'Traer el documento final impreso.' : '',
        estado, estado === 'realizada' ? inicia : null, id.get('admin')!,
        cerrada ? new Date(inicia.getTime() + 3 * 3_600_000) : null, final,
        cerrada ? (final! >= 51 ? 'aprobado' : 'desaprobado') : null,
        cerrada ? OBSERVACIONES_DEFENSA[i % OBSERVACIONES_DEFENSA.length] : '',
        cerrada ? calificador : null,
        estado === 'programada' ? i % 3 : 0, hace(12 + (i % 30)),
      ],
    );
  }
}

// ───────────────────────────── Asignaciones y tareas ─────────────────────────────

const PLANTILLAS_ASIGNACION: [string, string][] = [
  ['Capítulo 1: Planteamiento del problema', 'Antecedentes, formulación del problema, objetivos y justificación.'],
  ['Capítulo 2: Marco teórico', 'Revisión bibliográfica con al menos 15 referencias.'],
  ['Capítulo 3: Metodología', 'Diseño de la investigación, técnicas e instrumentos.'],
  ['Levantamiento de requisitos', 'Entrevistas y documento de requisitos funcionales y no funcionales.'],
  ['Modelo de datos', 'Diagrama entidad-relación y diccionario de datos.'],
  ['Prototipo de interfaz', 'Maquetas de las pantallas principales validadas con un usuario.'],
  ['Plan de pruebas', 'Casos de prueba, criterios de aceptación y datos de prueba.'],
  ['Avance del desarrollo', 'Módulos implementados y repositorio con el código fuente.'],
  ['Análisis de resultados', 'Tablas y gráficos con la interpretación de los resultados.'],
  ['Borrador de conclusiones', 'Conclusiones y recomendaciones alineadas a los objetivos.'],
];

async function sembrarAsignaciones(m: EntityManager, id: Ids, tesisId: Ids) {
  const docentes = DOCENTES.map((k) => id.get(k)!);
  const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM asignaciones WHERE creado_por = ANY($1)`, [docentes]);
  if (count >= 30) return;
  const elegibles = ['tema_aprobado', 'en_desarrollo', 'en_revision', 'jurado', 'sustentacion', 'aprobada', 'desaprobada'];
  for (let a = 0; a < 30; a++) {
    const docente = DOCENTES[a % DOCENTES.length]!;
    const [titulo, descripcion] = PLANTILLAS_ASIGNACION[a % PLANTILLAS_ASIGNACION.length]!;
    const apellido = usuarios.find((u) => u.clave === docente)!.nombre.split(' ')[1]!;
    const vence = dias(-25 + ((a * 5) % 75));
    const aid = uuidv7();
    await m.query(
      `INSERT INTO asignaciones (id, titulo, descripcion, vence_en, creado_por, creado_en) VALUES ($1,$2,$3,$4,$5,$6)`,
      [aid, `${titulo} · ${apellido}`, descripcion, vence, id.get(docente)!, hace(10 + ((a * 3) % 40))],
    );
    const propias = todasTesis.filter((t) => t.asesor === docente && elegibles.includes(t.estado));
    for (const [j, t] of propias.entries()) {
      const estado = vence < new Date()
        ? (['aprobado', 'aprobado', 'entregado', 'observado'] as const)[(a + j) % 4]
        : (['pendiente', 'pendiente', 'entregado'] as const)[(a + j) % 3];
      await m.query(`INSERT INTO tareas (id, asignacion_id, tesis_id, estado) VALUES ($1,$2,$3,$4)`, [uuidv7(), aid, tesisId.get(t.estudiante)!, estado]);
    }
  }
}

// ───────────────────────────── Cronograma ─────────────────────────────

async function sembrarCronograma(m: EntityManager, id: Ids, tesisId: Ids) {
  const creadores = ['admin', ...DOCENTES].map((k) => id.get(k)!);
  const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM eventos WHERE creado_por = ANY($1)`, [creadores]);
  if (count >= 30) return;
  const hitos: [string, number][] = [
    ['Entrega de propuestas de tesis', 7],
    ['Cierre de revisiones del primer borrador', 21],
    ['Inicio de sustentaciones', 45],
    ['Cierre de inscripción de perfiles', -12],
    ['Designación de tribunales', 14],
    ['Entrega de proyectos finales', 60],
    ['Cierre de actas del semestre', 80],
    ['Taller de redacción científica', 10],
    ['Reunión general de docentes asesores', 3],
    ['Feria de proyectos de grado', 35],
  ];
  for (const [titulo, offset] of hitos) {
    await m.query(
      `INSERT INTO eventos (id, tipo, titulo, detalle, inicia_en, tesis_id, creado_por) VALUES ($1,'hito',$2,'',$3,NULL,$4)`,
      [uuidv7(), titulo, dias(offset), id.get('admin')!],
    );
  }
  const titulosReunion = [
    'Revisión de avances del capítulo 2', 'Defensa interna del borrador', 'Seguimiento del cronograma', 'Revisión de observaciones del perfil',
    'Ensayo de la defensa', 'Planificación de la metodología', 'Revisión de resultados preliminares', 'Validación del prototipo',
  ];
  const lugares = ['Sala de reuniones 2', 'Laboratorio 3', 'Oficina del asesor', 'Videollamada', 'Aula 204'];
  const conAsesor = todasTesis.filter((t) => t.asesor && t.estado !== 'archivada');
  for (let j = 0; j < 26; j++) {
    const t = conAsesor[(j * 2) % conAsesor.length]!;
    await m.query(
      `INSERT INTO eventos (id, tipo, titulo, detalle, inicia_en, lugar, tesis_id, creado_por) VALUES ($1,'reunion',$2,'',$3,$4,$5,$6)`,
      [uuidv7(), titulosReunion[j % titulosReunion.length], dias(-12 + ((j * 3) % 40) + (j % 2 ? 0.25 : 0.6)), lugares[j % lugares.length], tesisId.get(t.estudiante)!, id.get(t.asesor!)!],
    );
  }
}

// ───────────────────────────── Notificaciones ─────────────────────────────

interface Aviso {
  tipo: string;
  titulo: (t: TesisSemilla, nombre: string) => string;
  detalle: (t: TesisSemilla, nombre: string) => string;
  enlace: (tid: string) => string;
}
const nombreCorto = (clave: string) => (todosUsuarios.find((u) => u.clave === clave)?.nombre ?? clave).split(' ').slice(0, 2).join(' ');
const avisosAdmin: Aviso[] = [
  { tipo: 'estado', titulo: () => 'Nuevo tema registrado', detalle: (t) => `${nombreCorto(t.estudiante)} · ${recortar(t.titulo, 70)}`, enlace: (tid) => `/tesis/${tid}` },
  { tipo: 'entrega', titulo: () => 'Perfil listo para designar tribunal', detalle: (t) => `${nombreCorto(t.estudiante)} espera la designación`, enlace: () => '/designaciones' },
  { tipo: 'sustentacion', titulo: () => 'Defensa pendiente de programar', detalle: (t) => recortar(t.titulo, 90), enlace: () => '/gestion/sustentaciones' },
  { tipo: 'acta', titulo: () => 'Acta lista para revisar', detalle: (t) => `${nombreCorto(t.estudiante)} · defensa realizada`, enlace: () => '/gestion/actas' },
];
const avisosDocente: Aviso[] = [
  { tipo: 'entrega', titulo: () => 'Nuevo avance del perfil', detalle: (t) => `${nombreCorto(t.estudiante)} · v2`, enlace: (tid) => `/mis-estudiantes/${tid}` },
  { tipo: 'estado', titulo: () => 'Tu estudiante cambió de etapa', detalle: (t) => recortar(t.titulo, 90), enlace: (tid) => `/mis-estudiantes/${tid}` },
  { tipo: 'dictamen', titulo: () => 'El tribunal emitió su dictamen', detalle: (t) => nombreCorto(t.estudiante), enlace: (tid) => `/mis-estudiantes/${tid}` },
  { tipo: 'reunion', titulo: () => 'Reunión programada', detalle: (t) => `Con ${nombreCorto(t.estudiante)}`, enlace: () => '/agenda' },
];
const avisosJurado: Aviso[] = [
  { tipo: 'jurado', titulo: () => 'Te designaron miembro del tribunal', detalle: (t) => recortar(t.titulo, 90), enlace: () => '/tesis-asignadas' },
  { tipo: 'revision', titulo: () => 'Hay un documento por evaluar', detalle: (t) => `${nombreCorto(t.estudiante)} · perfil`, enlace: () => '/tesis-asignadas' },
  { tipo: 'sustentacion', titulo: () => 'Defensa programada', detalle: (t) => `${nombreCorto(t.estudiante)} · ${recortar(t.titulo, 60)}`, enlace: () => '/sustentaciones' },
  { tipo: 'acta', titulo: () => 'Registra tu nota en el acta', detalle: (t) => nombreCorto(t.estudiante), enlace: () => '/sustentaciones' },
];
const avisosEstudiante: Aviso[] = [
  { tipo: 'tarea', titulo: () => 'Nueva tarea de tu asesor', detalle: () => 'Revisa la fecha de vencimiento', enlace: () => '/tareas' },
  { tipo: 'revision', titulo: () => 'Nueva observación en tu documento', detalle: () => OBSERVACIONES_TUTOR[0]!, enlace: () => '/mi-proyecto' },
  { tipo: 'estado', titulo: () => 'Tu proyecto avanzó de etapa', detalle: (t) => recortar(t.titulo, 90), enlace: () => '/mi-proyecto' },
  { tipo: 'reunion', titulo: () => 'Reunión con tu asesor', detalle: () => 'Consulta la agenda para ver el lugar y la hora', enlace: () => '/agenda' },
];

async function sembrarNotificaciones(m: EntityManager, id: Ids, tesisId: Ids) {
  const destinatarios: { key: string; avisos: Aviso[]; relacionadas: TesisSemilla[] }[] = [
    { key: 'admin', avisos: avisosAdmin, relacionadas: todasTesis },
    ...['marcela.rojas', 'carlos.mamani', 'patricia.flores', 'hector.quiroga'].map((key) => ({
      key, avisos: avisosDocente, relacionadas: todasTesis.filter((t) => t.asesor === key),
    })),
    ...['ricardo.salinas', 'lucia.vega', 'fernando.ortiz', 'silvia.camacho'].map((key) => ({
      key, avisos: avisosJurado, relacionadas: todasTesis.filter((t) => t.jurado && Object.values(t.jurado).includes(key)),
    })),
    ...['ana.choque', 'luis.apaza', 'jorge.nina', 'valeria.paz'].map((key) => ({
      key, avisos: avisosEstudiante, relacionadas: todasTesis.filter((t) => t.estudiante === key),
    })),
  ];
  for (const d of destinatarios) {
    const uid = id.get(d.key)!;
    const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM notificaciones WHERE usuario_id = $1`, [uid]);
    if (count >= 30 || !d.relacionadas.length) continue;
    for (let i = 0; i < 30; i++) {
      const aviso = d.avisos[i % d.avisos.length]!;
      const t = d.relacionadas[i % d.relacionadas.length]!;
      await m.query(
        `INSERT INTO notificaciones (id, usuario_id, tipo, titulo, detalle, enlace, leida_en, creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          uuidv7(), uid, aviso.tipo, aviso.titulo(t, d.key), recortar(aviso.detalle(t, d.key), 500), aviso.enlace(tesisId.get(t.estudiante)!),
          i < 6 ? null : hace(i * 0.7 - 0.2), hace(i * 0.7 + 0.1),
        ],
      );
    }
  }
}

// ───────────────────────────── Auditoría ─────────────────────────────

async function sembrarAuditoria(m: EntityManager, id: Ids, tesisId: Ids) {
  const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM registro_auditoria WHERE cambios @> '{"semilla": {"hasta": true}}'`);
  if (count > 0) return;
  const marca = { semilla: { desde: null, hasta: true } };
  const registrar = (entidad: string, entidadId: string, tid: string | null, accion: string, actor: string, cambios: object, edad: number) =>
    m.query(
      `INSERT INTO registro_auditoria (id, creado_en, entidad, entidad_id, tesis_id, accion, actor_id, cambios) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
      [uuidv7(), hace(edad), entidad, entidadId, tid, accion, id.get(actor)!, JSON.stringify({ ...cambios, ...marca })],
    );
  for (const [i, t] of todasTesis.entries()) {
    const tid = tesisId.get(t.estudiante)!;
    const edad = 45 + ((i * 7) % 60);
    await registrar('tesis', tid, tid, 'crear', t.estudiante, {
      titulo: { desde: null, hasta: t.titulo }, linea: { desde: null, hasta: t.linea }, estado: { desde: null, hasta: 'propuesta' },
    }, edad);
    if (t.estado !== 'propuesta') {
      await registrar('tesis', tid, tid, 'actualizar', t.asesor ?? 'admin', { estado: { desde: 'propuesta', hasta: t.estado === 'observada' ? 'observada' : 'tema_aprobado' } }, edad - 2);
    }
    if (t.jurado) {
      await registrar('tesis', tid, tid, 'actualizar', 'admin', { jurado: { desde: null, hasta: Object.values(t.jurado).map(nombreCorto) } }, edad - 12);
    }
    if (t.defensa) {
      await registrar('defensas', tid, tid, 'crear', 'admin', { estado: { desde: null, hasta: t.defensa === 'programada' ? 'programada' : 'realizada' } }, Math.max(1, edad - 30));
    }
  }
}

// ───────────────────────────── Cuentas y resumen ─────────────────────────────

async function crearCuentas(ds: DataSource, config: ReturnType<typeof cargarConfig>, emails: string[]) {
  const cuentas = new AprovisionadorCuentasFirebase(config);
  const filas: { id: string; correo: string; nombre: string; uidFirebase: string | null }[] = await ds.query(
    `SELECT id, correo, nombre, uid_firebase AS "uidFirebase" FROM usuarios WHERE correo = ANY($1)`,
    [emails],
  );
  for (const fila of filas) {
    if (fila.uidFirebase) continue;
    try {
      const uid = await cuentas.crearCuenta({ correo: fila.correo, password: PASSWORD, nombre: fila.nombre });
      await ds.query(`UPDATE usuarios SET uid_firebase = $1 WHERE id = $2`, [uid, fila.id]);
      console.log(`  cuenta creada: ${fila.correo}`);
    } catch (error) {
      if (error instanceof ErrorCuentaExistente) console.log(`  ya existía en Firebase (se enlaza al ingresar): ${fila.correo}`);
      else throw error;
    }
  }
}

function resumen(correo: (key: string) => string, conFirebase: boolean) {
  const estudiantes = todosUsuarios.filter((u) => u.rol === 'universitario');
  console.log('\nUsuarios de prueba:');
  for (const u of todosUsuarios.filter((u) => u.rol !== 'universitario')) console.log(`  ${u.rol.padEnd(14)} ${correo(u.clave)}`);
  console.log(`  universitario  ${estudiantes.length} estudiantes, por ejemplo:`);
  for (const u of estudiantes.slice(0, 4)) console.log(`                 ${correo(u.clave)}`);
  console.log(`\nResumen: ${todasTesis.length} tesis, ${todasTesis.filter((t) => t.defensa).length} defensas, 30 asignaciones.`);
  console.log(
    conFirebase
      ? `\nContraseña de todas las cuentas: ${PASSWORD}`
      : '\nSin cuentas en Firebase: ejecuta de nuevo con --firebase para poder iniciar sesión con estos correos.',
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
