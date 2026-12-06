import { CalendarioGoogle, EventoGoogle } from './calendario.service';

const CLAVE_SELECCION = 'calendarioSeleccionados';

/** Lunes 00:00 de la semana que contiene la fecha. */
export function inicioSemana(d: Date): Date {
    const dia = (d.getDay() + 6) % 7; // lunes = 0
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - dia);
}

export function sumarDias(d: Date, dias: number): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);
}

/** Clave de día "yyyy-MM-dd" en hora local. */
export function claveDia(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function horaCorta(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

/** Ids de calendarios elegidos; si no hay nada guardado, se usa el principal. */
export function leerSeleccion(calendarios: CalendarioGoogle[]): string[] {
    let guardados: string[] | null = null;
    try {
        const raw = localStorage.getItem(CLAVE_SELECCION);
        guardados = raw ? JSON.parse(raw) : null;
    } catch {
        guardados = null;
    }
    return calendarios
        .filter(c => (guardados ? guardados.includes(c.id) : c.esPrincipal))
        .map(c => c.id);
}

export function guardarSeleccion(ids: string[]): void {
    try {
        localStorage.setItem(CLAVE_SELECCION, JSON.stringify(ids));
    } catch {
        // Sin almacenamiento disponible: la selección solo dura la sesión de la página
    }
}

/** Eventos agrupados por día local; los de todo el día primero. */
export function agruparPorDia(eventos: EventoGoogle[]): Map<string, EventoGoogle[]> {
    const mapa = new Map<string, EventoGoogle[]>();
    for (const e of eventos) {
        const clave = claveDia(new Date(e.inicio));
        if (!mapa.has(clave)) mapa.set(clave, []);
        mapa.get(clave)!.push(e);
    }
    for (const lista of mapa.values()) {
        lista.sort((a, b) => Number(b.esTodoElDia) - Number(a.esTodoElDia)
            || new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
    }
    return mapa;
}

const MS_HORA = 3600000;
const ALTO_MINIMO_PX = 20;

export interface EventoColocado {
    evento: EventoGoogle;
    columna: number;
    columnas: number;
    arriba: number;
    alto: number;
}

function inicioDelDia(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Eventos con hora de un día, listos para pintar en la rejilla: recortados a ese día (00:00–24:00 local), con
 * `arriba`/`alto` en px desde las 00:00 y el reparto de columnas entre los que se traslapan.
 */
export function colocarEventosDelDia(eventos: EventoGoogle[], dia: Date, pxPorHora: number): EventoColocado[] {
    const ini = inicioDelDia(dia).getTime();
    const fin = sumarDias(inicioDelDia(dia), 1).getTime();

    const delDia = eventos
        .filter(e => !e.esTodoElDia)
        .map(e => {
            const i = new Date(e.inicio).getTime();
            const f = Math.max(new Date(e.fin).getTime(), i);
            return { e, i, f };
        })
        .filter(x => x.i < fin && (x.f > ini || x.i >= ini))
        .map(x => ({ e: x.e, i: Math.max(x.i, ini), f: Math.min(x.f, fin) }))
        .sort((a, b) => a.i - b.i || b.f - a.f);

    const salida: EventoColocado[] = [];
    let grupo: EventoColocado[] = [];
    let finGrupo = -Infinity;
    let colFin: number[] = [];

    const cerrar = () => {
        grupo.forEach(g => (g.columnas = colFin.length));
        salida.push(...grupo);
        grupo = [];
        colFin = [];
    };

    for (const x of delDia) {
        if (grupo.length && x.i >= finGrupo) cerrar();
        let col = colFin.findIndex(f => f <= x.i);
        if (col < 0) {
            col = colFin.length;
            colFin.push(0);
        }
        colFin[col] = Math.max(x.f, x.i + 1);
        finGrupo = Math.max(finGrupo, x.f, x.i + 1);
        grupo.push({
            evento: x.e,
            columna: col,
            columnas: 1,
            arriba: (x.i - ini) / MS_HORA * pxPorHora,
            alto: Math.max(ALTO_MINIMO_PX, (x.f - x.i) / MS_HORA * pxPorHora),
        });
    }
    cerrar();
    return salida;
}

/** Eventos de todo el día (o de varios días) como bandas sobre la semana que empieza en `semana`; el fin de Google es exclusivo. */
export function bandasTodoElDia(
    eventos: EventoGoogle[],
    semana: Date
): { evento: EventoGoogle; columnaInicio: number; span: number }[] {
    const lunes = inicioDelDia(semana);
    const domingoSig = sumarDias(lunes, 7);
    const dias = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
    const bandas: { evento: EventoGoogle; columnaInicio: number; span: number }[] = [];

    for (const e of eventos) {
        if (!e.esTodoElDia) continue;
        const desde = inicioDelDia(new Date(e.inicio));
        let hasta = inicioDelDia(new Date(e.fin));
        if (hasta <= desde) hasta = sumarDias(desde, 1);
        const a = desde < lunes ? lunes : desde;
        const b = hasta > domingoSig ? domingoSig : hasta;
        if (b <= a) continue;
        bandas.push({ evento: e, columnaInicio: dias(lunes, a), span: dias(a, b) });
    }
    return bandas;
}

/** Primer hueco de al menos `minimoMin` minutos entre las 08:00 y las 19:00 del día, o null si no hay. */
export function huecoLibre(eventosDelDia: EventoGoogle[], dia: Date, minimoMin: number): { desde: Date; hasta: Date } | null {
    const base = inicioDelDia(dia);
    const hora = (h: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), h).getTime();
    const minimo = minimoMin * 60000;
    let cursor = hora(8);
    const tope = hora(19);

    const lista = eventosDelDia
        .filter(e => !e.esTodoElDia)
        .map(e => ({ i: new Date(e.inicio).getTime(), f: new Date(e.fin).getTime() }))
        .sort((a, b) => a.i - b.i);

    for (const x of lista) {
        if (x.i - cursor >= minimo && x.i <= tope) return { desde: new Date(cursor), hasta: new Date(x.i) };
        cursor = Math.max(cursor, x.f);
    }
    return tope - cursor >= minimo ? { desde: new Date(cursor), hasta: new Date(tope) } : null;
}

/** Los 7 días (lunes a domingo) de la semana que contiene la fecha. */
export function tiraDeSemana(fecha: Date): Date[] {
    const lunes = inicioSemana(fecha);
    return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

/** Cuadrícula de semanas completas (lunes a domingo) que cubre el mes de `mes`, para el mini calendario. */
export function diasDelMes(mes: Date): { fecha: Date; delMes: boolean }[] {
    const primero = new Date(mes.getFullYear(), mes.getMonth(), 1);
    const ultimo = new Date(mes.getFullYear(), mes.getMonth() + 1, 0);
    const desde = inicioSemana(primero);
    const hasta = sumarDias(inicioSemana(ultimo), 7);
    const dias: { fecha: Date; delMes: boolean }[] = [];
    for (let d = desde; d < hasta; d = sumarDias(d, 1)) dias.push({ fecha: d, delMes: d.getMonth() === mes.getMonth() });
    return dias;
}

const clavePersona = (correo: string | null | undefined) => (correo ?? '').trim().toLowerCase();

/**
 * Otro evento del día que se traslapa con `evento` y comparte al menos un invitado (por correo). Devuelve el primero y
 * los nombres de quienes están en los dos; null si no hay choque o los eventos no traen invitados.
 */
export function choquesDe(evento: EventoGoogle, delDia: EventoGoogle[]): { otro: EventoGoogle; personas: string[] } | null {
    if (evento.esTodoElDia || !evento.asistentes?.length) return null;
    const ini = new Date(evento.inicio).getTime();
    const fin = new Date(evento.fin).getTime();
    for (const otro of delDia) {
        if (otro.id === evento.id || otro.esTodoElDia || !otro.asistentes?.length) continue;
        if (!(new Date(otro.inicio).getTime() < fin && ini < new Date(otro.fin).getTime())) continue;
        const suyos = new Set(otro.asistentes.map(a => clavePersona(a.correo)).filter(Boolean));
        const comunes = evento.asistentes.filter(a => clavePersona(a.correo) && suyos.has(clavePersona(a.correo)));
        if (comunes.length) return { otro, personas: comunes.map(a => a.nombre || a.correo || '') };
    }
    return null;
}

/** Invitados distintos (por correo) de una lista de eventos, ordenados por nombre. */
export function personasDe(eventos: EventoGoogle[]): { correo: string; nombre: string }[] {
    const mapa = new Map<string, { correo: string; nombre: string }>();
    for (const e of eventos) {
        for (const a of e.asistentes ?? []) {
            const k = clavePersona(a.correo);
            if (!k) continue;
            const actual = mapa.get(k);
            if (!actual || (!actual.nombre && a.nombre)) mapa.set(k, { correo: k, nombre: a.nombre || actual?.nombre || k });
        }
    }
    return [...mapa.values()].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}
