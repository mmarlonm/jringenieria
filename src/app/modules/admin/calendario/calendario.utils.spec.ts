import { EventoGoogle } from './calendario.service';
import { bandasTodoElDia, choquesDe, colocarEventosDelDia, diasDelMes, huecoLibre, personasDe, tiraDeSemana } from './calendario.utils';

/** Evento con hora local: ev('2026-12-09', '10:00', '11:00'). El fin puede ser '2026-12-10T02:00' completo. */
const iso = (dia: string, hora: string) => (hora.includes('T') ? hora : `${dia}T${hora}:00`);
const ev = (dia: string, ini: string, fin: string, extra: Partial<EventoGoogle> = {}): EventoGoogle => ({
    id: `${dia}-${ini}-${fin}`, calendarioId: 'c1', titulo: 'x', inicio: iso(dia, ini), fin: iso(dia, fin),
    esTodoElDia: false, ubicacion: null, enlace: null, color: '#2596be', ...extra
});
const dia = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const PX = 56;

describe('calendario.utils · rejilla', () => {
    it('colocarEventosDelDia_reparte_ancho_en_traslapes', () => {
        const r = colocarEventosDelDia([ev('2026-12-09', '10:00', '11:00'), ev('2026-12-09', '10:30', '11:30')], dia(2026, 12, 9), PX);
        expect(r.map(x => x.columnas)).toEqual([2, 2]);
        expect(r.map(x => x.columna).sort()).toEqual([0, 1]);
    });

    it('colocarEventosDelDia_tres_identicos_ninguno_queda_tapado', () => {
        const r = colocarEventosDelDia([1, 2, 3].map(i => ev('2026-12-09', '10:00', '11:00', { id: 'a' + i })), dia(2026, 12, 9), PX);
        expect(r.every(x => x.columnas === 3)).toBeTrue();
        expect(new Set(r.map(x => x.columna)).size).toBe(3);
    });

    it('colocarEventosDelDia_alto_minimo_20', () => {
        const r = colocarEventosDelDia([ev('2026-12-09', '10:00', '10:00'), ev('2026-12-09', '12:00', '12:10')], dia(2026, 12, 9), PX);
        expect(r.map(x => x.alto)).toEqual([20, 20]);
        expect(r[0].arriba).toBe(10 * PX);
    });

    it('colocarEventosDelDia_recorta_cruce_de_medianoche', () => {
        const cruza = ev('2026-12-09', '22:00', '2026-12-10T02:00');
        const d1 = colocarEventosDelDia([cruza], dia(2026, 12, 9), PX);
        const d2 = colocarEventosDelDia([cruza], dia(2026, 12, 10), PX);
        expect(d1.length).toBe(1);
        expect(d1[0].arriba).toBe(22 * PX);
        expect(d1[0].alto).toBe(2 * PX);
        expect(d2.length).toBe(1);
        expect(d2[0].arriba).toBe(0);
        expect(d2[0].alto).toBe(2 * PX);
    });

    it('colocarEventosDelDia_ignora_todo_el_dia_y_otros_dias', () => {
        const r = colocarEventosDelDia([
            ev('2026-12-09', '00:00', '2026-12-10T00:00', { esTodoElDia: true }),
            ev('2026-12-11', '10:00', '11:00')
        ], dia(2026, 12, 9), PX);
        expect(r).toEqual([]);
    });
});

describe('calendario.utils · bandas de todo el día', () => {
    const semana = dia(2026, 12, 7); // lunes

    it('bandasTodoElDia_recorta_a_la_semana_y_fin_exclusivo', () => {
        const b = bandasTodoElDia([
            ev('2026-12-09', '00:00', '2026-12-12T00:00', { esTodoElDia: true, id: 'mie-vie' }),
            ev('2026-12-06', '00:00', '2026-12-08T00:00', { esTodoElDia: true, id: 'viene-del-domingo' })
        ], semana);
        const mv = b.find(x => x.evento.id === 'mie-vie')!;
        expect([mv.columnaInicio, mv.span]).toEqual([2, 3]);
        const vd = b.find(x => x.evento.id === 'viene-del-domingo')!;
        expect([vd.columnaInicio, vd.span]).toEqual([0, 1]);
    });

    it('bandasTodoElDia_ignora_los_eventos_con_hora', () => {
        expect(bandasTodoElDia([ev('2026-12-09', '10:00', '11:00')], semana)).toEqual([]);
    });
});

describe('calendario.utils · hueco libre', () => {
    it('huecoLibre_devuelve_el_primer_hueco_de_90_min', () => {
        const h = huecoLibre([ev('2026-12-09', '08:00', '09:00'), ev('2026-12-09', '11:00', '12:00')], dia(2026, 12, 9), 90);
        expect(h).not.toBeNull();
        expect(h!.desde.getHours()).toBe(9);
        expect(h!.hasta.getHours()).toBe(11);
    });

    it('huecoLibre_null_si_el_dia_esta_lleno', () => {
        expect(huecoLibre([ev('2026-12-09', '08:00', '19:00')], dia(2026, 12, 9), 90)).toBeNull();
    });
});

describe('calendario.utils · fechas', () => {
    it('tiraDeSemana_son_7_dias_de_lunes_a_domingo', () => {
        const t = tiraDeSemana(dia(2026, 12, 9));
        expect(t.length).toBe(7);
        expect(t[0].getDate()).toBe(7);
        expect(t[6].getDate()).toBe(13);
    });

    it('diasDelMes_diciembre_2026_empieza_en_lunes_30_nov', () => {
        const d = diasDelMes(dia(2026, 12, 15));
        expect(d[0].fecha.getMonth()).toBe(10);
        expect(d[0].fecha.getDate()).toBe(30);
        expect(d[0].delMes).toBeFalse();
        expect(d[1].delMes).toBeTrue();
        expect(d.length % 7).toBe(0);
    });
});

describe('calendario.utils · personas y choques', () => {
    const con = (id: string, ini: string, fin: string, correos: string[]) =>
        ev('2026-12-09', ini, fin, { id, asistentes: correos.map(c => ({ nombre: c.split('@')[0].toUpperCase(), correo: c, estatus: 'accepted' })) });

    it('choquesDe_detecta_traslape_con_persona_en_comun', () => {
        const a = con('a', '09:00', '11:00', ['luis@jr.mx', 'beto@jr.mx']);
        const b = con('b', '10:00', '11:00', ['Luis@JR.mx']);
        const r = choquesDe(a, [a, b])!;
        expect(r.otro.id).toBe('b');
        expect(r.personas).toEqual(['LUIS']);
    });

    it('choquesDe_ignora_traslape_sin_persona_en_comun', () => {
        const a = con('a', '09:00', '11:00', ['luis@jr.mx']);
        const b = con('b', '10:00', '11:00', ['ana@jr.mx']);
        expect(choquesDe(a, [a, b])).toBeNull();
    });

    it('choquesDe_ignora_eventos_que_solo_se_tocan_en_el_borde', () => {
        const a = con('a', '09:00', '10:00', ['luis@jr.mx']);
        const b = con('b', '10:00', '11:00', ['luis@jr.mx']);
        expect(choquesDe(a, [a, b])).toBeNull();
    });

    it('choquesDe_null_para_eventos_sin_asistentes', () => {
        const a = ev('2026-12-09', '09:00', '11:00', { id: 'a' });
        const b = ev('2026-12-09', '10:00', '11:00', { id: 'b', asistentes: null });
        expect(choquesDe(a, [a, b])).toBeNull();
    });

    it('personasDe_unicas_y_ordenadas_por_nombre', () => {
        const a = con('a', '09:00', '10:00', ['luis@jr.mx', 'ana@jr.mx']);
        const b = con('b', '10:00', '11:00', ['LUIS@jr.mx', 'beto@jr.mx']);
        expect(personasDe([a, b]).map(p => p.correo)).toEqual(['ana@jr.mx', 'beto@jr.mx', 'luis@jr.mx']);
    });

    it('personasDe_sin_asistentes_devuelve_vacio', () => {
        expect(personasDe([ev('2026-12-09', '09:00', '10:00')])).toEqual([]);
    });
});
