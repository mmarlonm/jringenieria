import { desgloseVentasPorSucursal, sucursalDePartida } from './desglose-sucursal';

describe('Desglose de ventas por sucursal (detalle de partidas)', () => {
    it('La_sucursal_sale_del_almacen_como_en_el_procedimiento', () => {
        expect(sucursalDePartida('Factura Pachuca (ALMACEN PACHUCA)')).toBe('Pachuca');
        expect(sucursalDePartida('Factura Pachuca (SANTA JULIA)')).toBe('Pachuca');
        expect(sucursalDePartida('Factura Tableros (CIAT)')).toBe('Pachuca');
        expect(sucursalDePartida('Factura Tableros (TABLERO 1)')).toBe('Pachuca');
        expect(sucursalDePartida('Factura Puebla (ALMACEN PUEBLA)')).toBe('Puebla');
        expect(sucursalDePartida('Nota de Venta - ALMACEN QUERÉTARO')).toBe('Querétaro');
        // el concepto dice una sucursal pero el almacén manda
        expect(sucursalDePartida('Factura Puebla (ALMACEN QUERETARO)')).toBe('Querétaro');
        expect(sucursalDePartida('Nota de Crédito (ALMACEN PUEBLA)')).toBe('Puebla');
        expect(sucursalDePartida('')).toBeNull();
        expect(sucursalDePartida('Factura (MONTERREY)')).toBeNull();
    });

    it('Suma_el_neto_por_sucursal_y_empresa_y_cuadra_con_el_total', () => {
        const detalle = [
            { sucursal: 'Factura Pachuca (ALMACEN PACHUCA)', netoMovimiento: 1000, esMoral: false },
            { sucursal: 'Factura Pachuca (CIAT)', netoMovimiento: 500, esMoral: true },
            { sucursal: 'Factura Puebla (ALMACEN PUEBLA)', netoMovimiento: 300, esMoral: false },
            { sucursal: 'Nota de Crédito (ALMACEN PUEBLA)', netoMovimiento: -100, esMoral: false },
            { sucursal: 'Nota de Venta - ALMACEN QUERETARO', netoMovimiento: 200, esMoral: true }
        ];
        const filas = desgloseVentasPorSucursal(detalle);

        expect(filas.map((f) => f.sucursal)).toEqual(['Pachuca', 'Puebla', 'Querétaro']);
        expect(filas[0]).toEqual({ sucursal: 'Pachuca', fisicaSin: 1000, moralSin: 500 });
        expect(filas[1]).toEqual({ sucursal: 'Puebla', fisicaSin: 200, moralSin: 0 });
        expect(filas[2]).toEqual({ sucursal: 'Querétaro', fisicaSin: 0, moralSin: 200 });
        const total = filas.reduce((a, f) => a + f.fisicaSin + f.moralSin, 0);
        expect(total).toBe(1900); // = suma de todas las partidas (UtilidadBruta)
    });

    it('Lo_que_no_cae_en_una_sucursal_conocida_va_a_Otras_para_no_perder_dinero', () => {
        const filas = desgloseVentasPorSucursal([{ sucursal: 'Factura (MONTERREY)', netoMovimiento: 50, esMoral: false }]);
        expect(filas).toEqual([{ sucursal: 'Otras', fisicaSin: 50, moralSin: 0 }]);
        expect(desgloseVentasPorSucursal(null)).toEqual([]);
    });
});
