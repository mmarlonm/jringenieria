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
    tipo: 'texto' | 'archivo' | 'sistema' | 'sticker';
    contenido: string;
    fecha: string;
    archivo?: ChatArchivo | null;
}

export interface ChatSticker {
    id: number;
    nombre: string;
    tipo: string;
    /** true = Paquete JR (lo ven todos); false = de mi colección. */
    esPaquete: boolean;
}

export interface ChatStickers {
    paquete: ChatSticker[];
    mios: ChatSticker[];
    puedoEditarPaquete: boolean;
}

/** Sticker a enviar: uno subido o uno del paquete inicial del front (`stickers-base.ts`). */
export interface ChatEnviarSticker {
    stickerId?: number;
    base?: string;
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
