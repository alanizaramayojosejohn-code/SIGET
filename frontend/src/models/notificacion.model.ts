/** Notificación tal como la devuelve `GET /notifications`. */
export interface NotificacionApi {
  id: string
  kind: string
  title: string
  detail: string
  link: string | null
  createdAt: string
  readAt: string | null
}

/** Listado paginado de avisos con el total sin leer. */
export interface NotificacionesApi {
  data: NotificacionApi[]
  unread: number
}
