import { encontrarFilaPorFolio, normalizarFolio, rangoAlrededorDe } from './folio-factura';

/** Los folios de estas pruebas son inventados: el formato real del folio de CONTPAQi no se conoce, por eso se compara con tolerancia. */
describe('Folio de factura: normalizar y buscar en el reporte de ventas', () => {
    describe('normalizarFolio', () => {
        it('Separa_la_serie_y_quita_ceros_espacios_y_guiones', () => {
            expect(normalizarFolio('FJRQ0000000940')).toEqual({ serie: 'FJRQ', numero: '940' });
            expect(normalizarFolio('fjrq 940')).toEqual({ serie: 'FJRQ', numero: '940' });
            expect(normalizarFolio(' FJRQ-940 ')).toEqual({ serie: 'FJRQ', numero: '940' });
        });

        it('Un_folio_solo_numerico_no_tiene_serie_y_cero_se_queda_en_cero', () => {
            expect(normalizarFolio('940')).toEqual({ serie: '', numero: '940' });
            expect(normalizarFolio(940)).toEqual({ serie: '', numero: '940' });
            expect(normalizarFolio('0000')).toEqual({ serie: '', numero: '0' });
        });

        it('Vacio_o_sin_digitos_no_revienta', () => {
            expect(normalizarFolio(null)).toEqual({ serie: '', numero: '' });
            expect(normalizarFolio(undefined)).toEqual({ serie: '', numero: '' });
            expect(normalizarFolio('   ')).toEqual({ serie: '', numero: '' });
            expect(normalizarFolio('ABC')).toEqual({ serie: 'ABC', numero: '' });
        });
    });

    describe('encontrarFilaPorFolio', () => {
        const fila = (folio: any, documentoId = 1) => ({ folio, documentoId });

        it('Encuentra_el_folio_aunque_se_escriba_distinto', () => {
            const filas = [fila('FJRQ0000000939', 1), fila('FJRQ0000000940', 2)];
            expect(encontrarFilaPorFolio(filas, 'FJRQ 940')).toBe(filas[1]);
            expect(encontrarFilaPorFolio(filas, 'fjrq-0940')).toBe(filas[1]);
        });

        it('Distingue_series_distintas_con_el_mismo_numero', () => {
            const filas = [fila('FJRP940', 1), fila('FJRQ940', 2)];
            expect(encontrarFilaPorFolio(filas, 'FJRQ940')).toBe(filas[1]);
        });

        it('Si_el_reporte_trae_solo_el_numero_lo_encuentra_cuando_es_unico', () => {
            const filas = [fila('939', 1), fila('940', 2)];
            expect(encontrarFilaPorFolio(filas, 'FJRQ940')).toBe(filas[1]);
        });

        it('Si_el_reporte_trae_solo_el_numero_y_hay_dos_iguales_no_adivina', () => {
            const filas = [fila('940', 1), fila('940', 2)];
            expect(encontrarFilaPorFolio(filas, 'FJRQ940')).toBeUndefined();
        });

        it('No_confunde_series_distintas_por_tener_el_mismo_numero', () => {
            expect(encontrarFilaPorFolio([fila('FJRP940')], 'FJRQ940')).toBeUndefined();
        });

        it('Sin_coincidencia_o_con_texto_vacio_devuelve_undefined', () => {
            expect(encontrarFilaPorFolio([fila('FJRQ1')], 'FJRQ940')).toBeUndefined();
            expect(encontrarFilaPorFolio([fila('FJRQ1')], '   ')).toBeUndefined();
            expect(encontrarFilaPorFolio([], 'FJRQ940')).toBeUndefined();
            expect(encontrarFilaPorFolio(null as any, 'FJRQ940')).toBeUndefined();
        });

        it('Una_fila_sin_folio_no_se_toma_por_coincidencia', () => {
            expect(encontrarFilaPorFolio([fila(null), fila(undefined), fila('')], 'FJRQ940')).toBeUndefined();
        });
    });

    describe('rangoAlrededorDe', () => {
        it('Abre_dos_dias_antes_y_dos_despues_de_dia_completo', () => {
            const r = rangoAlrededorDe('2026-12-15', 2, 2)!;
            expect(r.inicio).toEqual(new Date(2026, 11, 13, 0, 0, 0, 0));
            expect(r.fin).toEqual(new Date(2026, 11, 17, 23, 59, 59, 999));
        });

        it('Acepta_la_fecha_completa_del_API_y_toma_solo_el_dia', () => {
            const r = rangoAlrededorDe('2026-12-15T00:00:00Z', 0, 0)!;
            expect(r.inicio).toEqual(new Date(2026, 11, 15, 0, 0, 0, 0));
            expect(r.fin).toEqual(new Date(2026, 11, 15, 23, 59, 59, 999));
        });

        it('Cruza_de_mes_y_de_anio', () => {
            const r = rangoAlrededorDe('2027-01-01', 2, 2)!;
            expect(r.inicio).toEqual(new Date(2026, 11, 30, 0, 0, 0, 0));
            expect(r.fin).toEqual(new Date(2027, 0, 3, 23, 59, 59, 999));
        });

        it('Fechas_vacias_o_imposibles_devuelven_null', () => {
            expect(rangoAlrededorDe(null)).toBeNull();
            expect(rangoAlrededorDe('')).toBeNull();
            expect(rangoAlrededorDe('basura')).toBeNull();
            expect(rangoAlrededorDe('2026-02-31')).toBeNull();
        });
    });
});
