/** Tipos del chat de equipo (espejo de los DTOs del API, en camelCase). */

export interface ChatConversacion {
    id: number;
    esGrupo: boolean;
    nombre: string;
    foto?: string | null;
    contactoId?: number | null;
    ultimoMensaje?: string | null;
    ultimoMensajeEn?: string | null;
    noLeidos: number;
    silenciado: boolean;
    pendientesAbiertos: number;
    soyAdmin: boolean;
}

export interface ChatContacto {
    id: number;
    nombre: string;
    foto?: string | null;
}

export interface ChatMiembro {
    usuarioId: number;
    nombre: string;
    foto?: string | null;
    esAdmin: boolean;
}

export interface ChatArchivo {
    nombre: string;
    tamano: number;
    tipo: string;
}

export interface ChatMensaje {
    id: number;
    chatId: number;
    remitenteId: number;
    remitenteNombre: string;
    tipo: 'texto' | 'archivo' | 'sistema';
    contenido: string;
    fecha: string;
    archivo?: ChatArchivo | null;
}

export interface ChatPendiente {
    id: number;
    chatId: number;
    chatNombre: string;
    mensajeId?: number | null;
    texto: string;
    asignadoAId: number;
    asignadoANombre: string;
    /** Solo la fecha, `yyyy-MM-dd`. */
    fechaLimite?: string | null;
    creadoPorId: number;
    hecho: boolean;
    fechaHecho?: string | null;
}

export interface ChatPendienteCrear {
    mensajeId?: number | null;
    texto: string;
    asignadoAId: number;
    fechaLimite?: string | null;
}
