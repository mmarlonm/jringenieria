import {
    destinosDevolucion,
    etiquetaMotivoDevolucion,
    etiquetaResolucionDevolucion,
    formatearFechaCalendario,
    MOTIVOS_DEVOLUCION_MANUALES,
    tieneMasDeCuatroDecimales
} from './almacen.utils';

describe('almacen.utils', () => {
    it('formatearFechaCalendario_no_depende_de_la_zona', () => {
        const dateSpy = spyOn(window, 'Date').and.callThrough();

        expect(formatearFechaCalendario('2026-12-01')).toBe('01/12/2026');
        expect(formatearFechaCalendario('2026-01-31')).toBe('31/01/2026');
        expect(formatearFechaCalendario('2024-02-29')).toBe('29/02/2024');
        expect(formatearFechaCalendario(null)).toBe('—');
        expect(formatearFechaCalendario(undefined)).toBe('—');
        expect(formatearFechaCalendario('')).toBe('—');
        expect(formatearFechaCalendario('2026-02-30')).toBe('—');
        expect(formatearFechaCalendario('invalida')).toBe('—');

        expect(dateSpy).not.toHaveBeenCalled();
    });

    it('destinosDevolucion_sigue_las_transiciones_del_contrato', () => {
        expect(destinosDevolucion('Abierta')).toEqual(['EnviadaProveedor', 'Cancelada']);
        expect(destinosDevolucion('EnviadaProveedor')).toEqual(['Resuelta', 'Cancelada']);
        expect(destinosDevolucion('Resuelta')).toEqual([]);
        expect(destinosDevolucion('Cancelada')).toEqual([]);
    });

    it('los_motivos_manuales_no_incluyen_el_excedente_que_crea_el_sistema', () => {
        expect(MOTIVOS_DEVOLUCION_MANUALES).toEqual(['Danado', 'NoCorresponde', 'Calidad', 'Otro']);
        expect(etiquetaMotivoDevolucion('ExcedenteNoAutorizado')).toBe('Excedente no autorizado');
        expect(etiquetaResolucionDevolucion(null)).toBe('—');
        expect(etiquetaResolucionDevolucion('NotaCredito')).toBe('Nota de crédito');
    });

    it('tieneMasDeCuatroDecimales_cuenta_decimales_significativos', () => {
        expect(tieneMasDeCuatroDecimales('1.2345')).toBeFalse();
        expect(tieneMasDeCuatroDecimales('1.23450')).toBeFalse();
        expect(tieneMasDeCuatroDecimales('1.23456')).toBeTrue();
        expect(tieneMasDeCuatroDecimales(2)).toBeFalse();
        expect(tieneMasDeCuatroDecimales(null)).toBeFalse();
        expect(tieneMasDeCuatroDecimales('')).toBeFalse();
    });
});
