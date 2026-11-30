import { enteroALetras, importeConLetra } from './importe-con-letra';

describe('importeConLetra', () => {
    it('Coincide_con_el_formato_de_la_cotizacion_de_CONTPAQi', () => {
        expect(importeConLetra(2412.8)).toBe('dos mil cuatrocientos doce Pesos 80/100 M.N.');
    });

    it('Singular_cero_y_centavos_con_cero_a_la_izquierda', () => {
        expect(importeConLetra(1)).toBe('un Peso 00/100 M.N.');
        expect(importeConLetra(0)).toBe('cero Pesos 00/100 M.N.');
        expect(importeConLetra(0.05)).toBe('cero Pesos 05/100 M.N.');
    });

    it('Redondea_a_centavos_y_arrastra_el_peso', () => {
        expect(importeConLetra(9.999)).toBe('diez Pesos 00/100 M.N.');
        expect(importeConLetra(1.5)).toBe('un Peso 50/100 M.N.');
    });

    it('Apocope_de_uno_y_veintiuno_antes_de_mil_y_de_la_moneda', () => {
        expect(importeConLetra(21)).toBe('veintiún Pesos 00/100 M.N.');
        expect(importeConLetra(31)).toBe('treinta y un Pesos 00/100 M.N.');
        expect(importeConLetra(21000)).toBe('veintiún mil Pesos 00/100 M.N.');
        expect(importeConLetra(101)).toBe('ciento un Pesos 00/100 M.N.');
        expect(importeConLetra(1000)).toBe('mil Pesos 00/100 M.N.');
        expect(importeConLetra(1001)).toBe('mil un Pesos 00/100 M.N.');
    });

    it('Cien_ciento_y_las_centenas', () => {
        expect(importeConLetra(100)).toBe('cien Pesos 00/100 M.N.');
        expect(importeConLetra(115)).toBe('ciento quince Pesos 00/100 M.N.');
        expect(importeConLetra(500)).toBe('quinientos Pesos 00/100 M.N.');
        expect(importeConLetra(999)).toBe('novecientos noventa y nueve Pesos 00/100 M.N.');
        expect(importeConLetra(100000)).toBe('cien mil Pesos 00/100 M.N.');
    });

    it('Millones_con_de_solo_cuando_son_exactos', () => {
        expect(importeConLetra(1_000_000)).toBe('un millón de Pesos 00/100 M.N.');
        expect(importeConLetra(2_000_000.5)).toBe('dos millones de Pesos 50/100 M.N.');
        expect(importeConLetra(1_500_321.99)).toBe('un millón quinientos mil trescientos veintiún Pesos 99/100 M.N.');
        expect(importeConLetra(21_000_000)).toBe('veintiún millones de Pesos 00/100 M.N.');
    });

    it('Dolares_con_sufijo_USD', () => {
        expect(importeConLetra(2000, 'USD')).toBe('dos mil Dólares 00/100 USD');
        expect(importeConLetra(1, 'usd')).toBe('un Dólar 00/100 USD');
    });

    it('Importe_invalido_se_trata_como_cero_y_negativo_como_su_valor_absoluto', () => {
        expect(importeConLetra(NaN)).toBe('cero Pesos 00/100 M.N.');
        expect(importeConLetra(-50)).toBe('cincuenta Pesos 00/100 M.N.');
    });

    it('enteroALetras_rechaza_lo_que_no_sabe_convertir', () => {
        expect(() => enteroALetras(1.5)).toThrowError(RangeError);
        expect(() => enteroALetras(-1)).toThrowError(RangeError);
        expect(() => enteroALetras(1_000_000_000_000)).toThrowError(RangeError);
    });
});
