import { AbstractControl, ValidationErrors } from '@angular/forms';

/** México usa UTC−6 todo el año (sin horario de verano desde 2022). */
const OFFSET_MX_HORAS = 6;

/** «2026-12-01T09:30» (hora de México, como la da <input type="datetime-local">) → ISO UTC con Z. */
export function mxAUtc(valorLocal: string): string {
    return new Date(`${valorLocal.length === 16 ? valorLocal + ':00' : valorLocal}-06:00`).toISOString();
}

/** ISO UTC (con Z) → «YYYY-MM-DDTHH:mm» en hora de México, para <input type="datetime-local">. */
export function utcAMx(iso: string): string {
    const d = new Date(new Date(iso).getTime() - OFFSET_MX_HORAS * 3600 * 1000);
    return d.toISOString().slice(0, 16);
}

/** «Ahora» en hora de México con el formato de <input type="datetime-local"> (para su atributo max). */
export function ahoraMx(): string {
    return utcAMx(new Date().toISOString());
}

/** Quien captura es el usuario actual (el API lo toma del token; esto solo decide qué botones se muestran). */
export function usuarioActualId(): number | null {
    try {
        const info = JSON.parse(localStorage.getItem('userInformation') || '{}');
        const id = info?.usuario?.usuarioId ?? info?.usuario?.id ?? info?.idUsuario ?? info?.id;
        return id != null ? Number(id) : null;
    } catch {
        return null;
    }
}

export function esAdmin(): boolean {
    try {
        const info = JSON.parse(localStorage.getItem('userInformation') || '{}');
        const roles: unknown[] = Array.isArray(info?.roles) ? info.roles : [];
        return roles.some((r) => String(r ?? '').toLowerCase() === 'admin');
    } catch {
        return false;
    }
}

/** Quien lo capturó o un administrador pueden editar o dar de baja (como lo exige el API). */
export function puedeEditarIncidente(creadoPorUsuarioId: number | null | undefined): boolean {
    if (esAdmin()) return true;
    const yo = usuarioActualId();
    return yo != null && creadoPorUsuarioId != null && yo === creadoPorUsuarioId;
}

/** Un incidente «Resuelto» exige describir la solución aplicada (mínimo 10 caracteres), igual que el API. */
export function resueltoExigeSolucion(grupo: AbstractControl): ValidationErrors | null {
    const estatus = grupo.get('estatus')?.value;
    const solucion = String(grupo.get('solucionAplicada')?.value ?? '').trim();
    return estatus === 'Resuelto' && solucion.length < 10 ? { solucionRequerida: true } : null;
}

export function formatearTamano(bytes: number): string {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
