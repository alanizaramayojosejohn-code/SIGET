/** Notificación tal como la devuelve `GET /notifications`. */
export interface NotificacionApi {
  id: string
  tipo: string
  titulo: string
  detalle: string
  enlace: string | null
  creadoEn: string
  leidaEn: string | null
}

/** Listado paginado de avisos con el total sin leer. */
export interface NotificacionesApi {
  datos: NotificacionApi[]
  noLeidas: number
}
