import { CatalogoProspecto } from './catalogo-prospectos.service';

/** Fecha de calendario para el API: yyyy-MM-dd con los componentes locales (sin corrimiento de zona). */
export function aFechaApi(valor: Date | string | null | undefined): string | null {
    if (!valor) return null;
    if (typeof valor === 'string') {
        const m = /^(\d{4}-\d{2}-\d{2})/.exec(valor);
        if (m) return m[1];
    }
    const d = new Date(valor);
    if (isNaN(d.getTime())) return null;
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Fecha de calendario del API (yyyy-MM-dd[THH:mm…]) como Date local, para el datepicker. */
export function deFechaApi(valor: string | null | undefined): Date | null {
    const m = valor ? /^(\d{4})-(\d{2})-(\d{2})/.exec(valor) : null;
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export type ClaveAlarma = 'vencida' | 'hoy' | 'proxima' | 'ok' | 'cerrado';

export interface EstadoAlarma {
    clave: ClaveAlarma;
    texto: string;
    /** Clases de Tailwind de la etiqueta. */
    clases: string;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Semáforo de la alarma de 30 días para la lista y la ficha. */
export function estadoAlarma(p: Pick<CatalogoProspecto, 'estatus' | 'alarmaVencida' | 'diasParaSeguimiento'>): EstadoAlarma {
    if (p.estatus !== 'Activo') {
        return { clave: 'cerrado', texto: p.estatus, clases: 'bg-slate-100 text-slate-600' };
    }
    const d = p.diasParaSeguimiento;
    if (p.alarmaVencida && d < 0) {
        return { clave: 'vencida', texto: `Vencido hace ${plural(-d, 'día', 'días')}`, clases: 'bg-red-100 text-red-700' };
    }
    if (p.alarmaVencida) return { clave: 'hoy', texto: 'Toca hoy', clases: 'bg-amber-100 text-amber-800' };
    if (d <= 7) return { clave: 'proxima', texto: `En ${plural(d, 'día', 'días')}`, clases: 'bg-amber-50 text-amber-700' };
    return { clave: 'ok', texto: `En ${d} días`, clases: 'bg-emerald-50 text-emerald-700' };
}

/** Mensaje de error del API (`{ mensaje }`) o uno genérico. */
export function mensajeDeError(err: any, porDefecto = 'No se pudo completar la operación.'): string {
    return err?.error?.mensaje || err?.error?.message || (typeof err?.error === 'string' ? err.error : '') || porDefecto;
}
