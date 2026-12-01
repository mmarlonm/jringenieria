import { aFechaApi, deFechaApi, estadoAlarma, mensajeDeError } from './catalogo-prospectos.utils';

describe('Catálogo de Prospectos: utilidades', () => {
    describe('aFechaApi / deFechaApi (fecha de calendario sin corrimiento de zona)', () => {
        it('Una_fecha_local_se_manda_como_yyyy_MM_dd_aunque_sea_casi_medianoche', () => {
            expect(aFechaApi(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
            expect(aFechaApi(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
        });

        it('Una_cadena_del_API_conserva_su_dia', () => {
            expect(aFechaApi('2026-12-31T00:00:00')).toBe('2026-12-31');
            expect(aFechaApi('2026-12-31')).toBe('2026-12-31');
        });

        it('Lo_vacio_o_invalido_es_null', () => {
            expect(aFechaApi(null)).toBeNull();
            expect(aFechaApi(undefined)).toBeNull();
            expect(aFechaApi('')).toBeNull();
            expect(aFechaApi('no es fecha')).toBeNull();
        });

        it('Del_API_al_datepicker_es_fecha_local_del_mismo_dia', () => {
            const d = deFechaApi('2026-12-31T00:00:00')!;
            expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 31]);
            expect(deFechaApi(null)).toBeNull();
            expect(deFechaApi('x')).toBeNull();
        });
    });

    describe('estadoAlarma (semáforo de los 30 días)', () => {
        const base = { estatus: 'Activo', alarmaVencida: false, diasParaSeguimiento: 30 };

        it('Vencido_en_rojo_con_los_dias_de_atraso', () => {
            const e = estadoAlarma({ ...base, alarmaVencida: true, diasParaSeguimiento: -5 });
            expect(e.clave).toBe('vencida');
            expect(e.texto).toBe('Vencido hace 5 días');
            expect(e.clases).toContain('red');
            expect(estadoAlarma({ ...base, alarmaVencida: true, diasParaSeguimiento: -1 }).texto).toBe('Vencido hace 1 día');
        });

        it('El_dia_que_toca_es_Toca_hoy', () => {
            const e = estadoAlarma({ ...base, alarmaVencida: true, diasParaSeguimiento: 0 });
            expect(e.clave).toBe('hoy');
            expect(e.texto).toBe('Toca hoy');
        });

        it('Dentro_de_7_dias_es_proxima_y_despues_es_al_corriente', () => {
            expect(estadoAlarma({ ...base, diasParaSeguimiento: 1 })).toEqual(jasmine.objectContaining({ clave: 'proxima', texto: 'En 1 día' }));
            expect(estadoAlarma({ ...base, diasParaSeguimiento: 7 }).clave).toBe('proxima');
            expect(estadoAlarma({ ...base, diasParaSeguimiento: 8 })).toEqual(jasmine.objectContaining({ clave: 'ok', texto: 'En 8 días' }));
        });

        it('Convertido_o_descartado_no_tienen_alarma', () => {
            const c = estadoAlarma({ estatus: 'Convertido', alarmaVencida: false, diasParaSeguimiento: -40 });
            expect(c.clave).toBe('cerrado');
            expect(c.texto).toBe('Convertido');
            expect(estadoAlarma({ estatus: 'Descartado', alarmaVencida: false, diasParaSeguimiento: -3 }).texto).toBe('Descartado');
        });
    });

    describe('mensajeDeError', () => {
        it('Toma_el_mensaje_del_API_y_si_no_hay_usa_el_generico', () => {
            expect(mensajeDeError({ error: { mensaje: 'Faltan datos: empresa.' } })).toBe('Faltan datos: empresa.');
            expect(mensajeDeError({ error: 'texto plano' })).toBe('texto plano');
            expect(mensajeDeError({})).toBe('No se pudo completar la operación.');
            expect(mensajeDeError(null, 'Otro')).toBe('Otro');
        });
    });
});
