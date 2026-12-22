import { EstadoFisico, EstatusEntrega, EstatusLineaRecepcion } from './almacen.types';

export const ETIQUETAS_ESTATUS: Record<EstatusEntrega, string> = {
    Pendiente: 'Pendiente',
    Parcial: 'Parcial',
    Completa: 'Completa',
    Vencida: 'Vencida'
};

export const CLASES_ESTATUS: Record<EstatusEntrega, string> = {
    Pendiente: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
    Parcial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Completa: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Vencida: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

export const CLASE_SIN_ABRIR = 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

export const ETIQUETAS_ESTADO_FISICO: Record<EstadoFisico, string> = {
    Bueno: 'Bueno',
    Danado: 'Dañado',
    Incompleto: 'Incompleto'
};

export const CLASES_ESTADO_FISICO: Record<EstadoFisico, string> = {
    Bueno: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Danado: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    Incompleto: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
};

export const ETIQUETAS_ESTATUS_LINEA: Record<EstatusLineaRecepcion, string> = {
    Aceptada: 'Aceptada',
    PendienteAutorizacion: 'Pendiente de autorización',
    Rechazada: 'Rechazada'
};

export const CLASES_ESTATUS_LINEA: Record<EstatusLineaRecepcion, string> = {
    Aceptada: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    PendienteAutorizacion: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    Rechazada: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

export function etiquetaEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? ETIQUETAS_ESTATUS[estatus] : 'Sin abrir';
}

export function claseEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? CLASES_ESTATUS[estatus] : CLASE_SIN_ABRIR;
}

export function etiquetaEstadoFisico(estado: EstadoFisico): string {
    return ETIQUETAS_ESTADO_FISICO[estado];
}

export function claseEstadoFisico(estado: EstadoFisico): string {
    return CLASES_ESTADO_FISICO[estado];
}

export function etiquetaEstatusLinea(estatus: EstatusLineaRecepcion): string {
    return ETIQUETAS_ESTATUS_LINEA[estatus];
}

export function claseEstatusLinea(estatus: EstatusLineaRecepcion): string {
    return CLASES_ESTATUS_LINEA[estatus];
}

/** Formatea una fecha calendario yyyy-MM-dd a dd/MM/yyyy sin pasar por Date (inmune a zona horaria). */
export function formatearFechaCalendario(valor: string | null | undefined): string {
    if (!valor) {
        return '—';
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
    if (!match) {
        return '—';
    }
    const anio = Number(match[1]);
    const mes = Number(match[2]);
    const dia = Number(match[3]);
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
        return '—';
    }
    const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
    const diasPorMes = [31, bisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (dia > diasPorMes[mes - 1]) {
        return '—';
    }
    return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Devuelve la fecha de hoy (yyyy-MM-dd) en zona America/Mexico_City. */
export function hoyCalendarioMexico(ahora: Date = new Date()): string {
    try {
        const partes = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Mexico_City',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(ahora);
        const anio = partes.find((p) => p.type === 'year')?.value;
        const mes = partes.find((p) => p.type === 'month')?.value;
        const dia = partes.find((p) => p.type === 'day')?.value;
        if (anio && mes && dia) {
            return `${anio}-${mes}-${dia}`;
        }
    } catch {
        // Fallback a fecha local si el entorno no soporta zonas IANA.
    }
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
}

/** Extrae el `mensaje` del contrato de errores del API o devuelve un texto seguro en español. */
export function mensajeErrorAlmacen(err: unknown, fallback = 'Ocurrió un error al consultar Almacén.'): string {
    const e = err as { status?: number; error?: { mensaje?: unknown } | null } | null | undefined;
    const mensaje = e?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje.trim() !== '') {
        return mensaje.trim();
    }
    if (e?.status === 403) {
        return 'No tienes permiso para realizar esta acción.';
    }
    if (e?.status === 0) {
        return 'No se pudo conectar con el servidor.';
    }
    return fallback;
}
