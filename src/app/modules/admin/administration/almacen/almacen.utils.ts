import { EstatusEntrega } from './almacen.types';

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

export function etiquetaEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? ETIQUETAS_ESTATUS[estatus] : 'Sin abrir';
}

export function claseEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? CLASES_ESTATUS[estatus] : CLASE_SIN_ABRIR;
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
