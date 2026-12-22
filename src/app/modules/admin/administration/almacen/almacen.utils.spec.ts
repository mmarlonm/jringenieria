import { formatearFechaCalendario } from './almacen.utils';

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
});
