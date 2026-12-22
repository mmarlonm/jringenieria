import { TestBed } from '@angular/core/testing';
import { BackOrderFila } from '../almacen.types';
import { BackOrdersExcelService, COLUMNAS_BACK_ORDERS } from './back-orders-excel.service';

function fila(parcial: Partial<BackOrderFila> = {}): BackOrderFila {
    return {
        folioOC: 'OC-1234',
        proveedor: 'Proveedor Ficticio SA de CV',
        sucursal: 'Querétaro',
        razonSocial: 'Empresa Ficticia SA de CV',
        idSolicitud: 1234,
        idOcPartida: 11,
        fechaEmisionOc: '2026-12-01',
        codigoProducto: 'INT-0001',
        descripcion: 'Interruptor termomagnético 3P 63A',
        cantidadSolicitada: 10,
        cantidadRecibida: 6,
        cantidadPendiente: 4,
        precioUnitario: 250.5,
        importeTotalCompra: 2505,
        importePendiente: 1002,
        fechaCompromiso: '2026-12-28',
        fechaUltimaRecepcion: '2026-12-22',
        estatusEntrega: 'Parcial',
        observaciones: null,
        cantidadDevuelta: 1,
        sinFactura: true,
        cantidadFacturada: null,
        cantidadPendienteFacturar: null,
        folioFactura: null,
        ...parcial
    };
}

describe('BackOrdersExcelService (G4)', () => {
    let servicio: BackOrdersExcelService;

    beforeEach(() => {
        servicio = TestBed.inject(BackOrdersExcelService);
    });

    async function leer(blob: Blob) {
        const ExcelJS = (await import('exceljs')).default;
        const libro = new ExcelJS.Workbook();
        await libro.xlsx.load(await blob.arrayBuffer());
        return libro.worksheets[0];
    }

    it('Las_columnas_son_los_15_campos_de_JR_mas_devuelta_sin_factura_y_las_tres_de_facturacion', () => {
        expect(COLUMNAS_BACK_ORDERS.map((c) => c.encabezado)).toEqual([
            'Folio OC',
            'Proveedor',
            'Fecha de emisión',
            'Código',
            'Descripción',
            'Cantidad solicitada',
            'Cantidad recibida (neta)',
            'Cantidad pendiente',
            'Precio unitario',
            'Importe total de la compra',
            'Importe pendiente',
            'Fecha compromiso',
            'Fecha de última recepción',
            'Estatus de entrega',
            'Observaciones',
            'Cantidad devuelta',
            'Sin factura',
            'Cantidad facturada',
            'Cantidad pendiente de facturar',
            'Folio factura'
        ]);
    });

    it('El_archivo_trae_el_encabezado_y_los_valores_de_cada_fila', async () => {
        const hoja = await leer(await servicio.generar([fila(), fila({ folioOC: 'OC-2000', observaciones: 'Cerrada por el proveedor' })]));

        expect(hoja.name).toBe('Back Orders');
        expect(hoja.rowCount).toBe(3);
        expect(hoja.getRow(1).getCell(1).value).toBe('Folio OC');

        const r = hoja.getRow(2);
        expect(r.getCell(1).value).toBe('OC-1234');
        expect(r.getCell(2).value).toBe('Proveedor Ficticio SA de CV');
        expect(r.getCell(3).value).toBe('01/12/2026');
        expect(r.getCell(4).value).toBe('INT-0001');
        expect(r.getCell(6).value).toBe(10);
        expect(r.getCell(7).value).toBe(6);
        expect(r.getCell(8).value).toBe(4);
        expect(r.getCell(9).value).toBe(250.5);
        expect(r.getCell(10).value).toBe(2505);
        expect(r.getCell(11).value).toBe(1002);
        expect(r.getCell(12).value).toBe('28/12/2026');
        expect(r.getCell(13).value).toBe('22/12/2026');
        expect(r.getCell(14).value).toBe('Parcial');
        expect(r.getCell(16).value).toBe(1);
        expect(r.getCell(17).value).toBe('Sí');
        expect(hoja.getRow(3).getCell(1).value).toBe('OC-2000');
        expect(hoja.getRow(3).getCell(15).value).toBe('Cerrada por el proveedor');
    });

    it('Las_tres_columnas_de_facturacion_traen_sus_valores_y_el_folio_es_texto_aunque_empiece_como_formula', async () => {
        const ExcelJS = (await import('exceljs')).default;
        const hoja = await leer(
            await servicio.generar([fila({ cantidadFacturada: 4.5, cantidadPendienteFacturar: 5.5, folioFactura: '=1+1' })])
        );

        const r = hoja.getRow(2);
        expect(r.getCell(18).value).toBe(4.5);
        expect(r.getCell(19).value).toBe(5.5);
        expect(r.getCell(18).type).toBe(ExcelJS.ValueType.Number);
        expect(r.getCell(18).numFmt).toContain('#,##0.####');
        expect(r.getCell(20).type).toBe(ExcelJS.ValueType.String);
        expect(r.getCell(20).value).toBe('=1+1');
    });

    it('Las_dos_cantidades_de_facturacion_son_numeros_y_conservan_hasta_6_decimales_en_el_formato', async () => {
        const ExcelJS = (await import('exceljs')).default;
        const hoja = await leer(await servicio.generar([fila({ cantidadFacturada: 0.000025, cantidadPendienteFacturar: 0.999975 })]));

        const r = hoja.getRow(2);
        for (const columna of [18, 19]) {
            expect(r.getCell(columna).type).withContext(`columna ${columna}`).toBe(ExcelJS.ValueType.Number);
            expect(r.getCell(columna).numFmt).withContext(`columna ${columna}`).toContain('#,##0.######');
        }
        expect(r.getCell(18).value).toBe(0.000025);
        expect(r.getCell(19).value).toBe(0.999975);
    });

    it('Sin_facturas_las_tres_columnas_de_facturacion_quedan_vacias', async () => {
        const hoja = await leer(await servicio.generar([fila({ cantidadFacturada: null, cantidadPendienteFacturar: null, folioFactura: null })]));

        const r = hoja.getRow(2);
        expect(r.getCell(18).value).toBeNull();
        expect(r.getCell(19).value).toBeNull();
        expect(r.getCell(20).value).toBeNull();
    });

    it('Los_numeros_son_celdas_numericas_y_los_importes_llevan_formato_de_moneda', async () => {
        const hoja = await leer(await servicio.generar([fila()]));

        expect(typeof hoja.getRow(2).getCell(10).value).toBe('number');
        expect(hoja.getRow(2).getCell(10).numFmt).toContain('#,##0.00');
        expect(hoja.getRow(2).getCell(9).numFmt).toContain('#,##0.00');
    });

    it('Los_nulos_quedan_como_celdas_vacias_y_sin_factura_distingue_Si_y_No', async () => {
        const hoja = await leer(
            await servicio.generar([
                fila({ fechaCompromiso: null, fechaUltimaRecepcion: null, observaciones: null, sinFactura: false, estatusEntrega: null })
            ])
        );

        const r = hoja.getRow(2);
        expect(r.getCell(12).value).toBeNull();
        expect(r.getCell(13).value).toBeNull();
        expect(r.getCell(14).value).toBeNull();
        expect(r.getCell(15).value).toBeNull();
        expect(r.getCell(17).value).toBe('No');
    });

    it('Un_texto_que_empieza_como_formula_queda_como_texto_y_no_se_evalua', async () => {
        const ExcelJS = (await import('exceljs')).default;
        const hoja = await leer(await servicio.generar([fila({ descripcion: '=SUMA(A1:A2)', observaciones: '+cmd|calc' })]));

        const descripcion = hoja.getRow(2).getCell(5);
        expect(descripcion.type).toBe(ExcelJS.ValueType.String);
        expect(descripcion.value).toBe('=SUMA(A1:A2)');
        expect(hoja.getRow(2).getCell(15).type).toBe(ExcelJS.ValueType.String);
        expect(hoja.getRow(2).getCell(15).value).toBe('+cmd|calc');
    });

    it('Con_cero_filas_igual_genera_el_encabezado', async () => {
        const hoja = await leer(await servicio.generar([]));

        expect(hoja.rowCount).toBe(1);
        expect(hoja.getRow(1).getCell(17).value).toBe('Sin factura');
    });

    it('Exportar_baja_el_archivo_con_la_fecha_de_Mexico_desde_un_enlace_temporal_del_navegador', async () => {
        const clics: HTMLAnchorElement[] = [];
        const crear = spyOn(URL, 'createObjectURL').and.returnValue('blob:prueba');
        spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
            clics.push(this);
            // El enlace está en el documento mientras se hace clic.
            expect(document.body.contains(this)).toBeTrue();
        });

        // 03:00 UTC del 15 es todavía el 14 a las 21:00 en México (UTC-6); una fecha pasada evita coincidir con «hoy».
        await servicio.exportar([fila()], new Date('2026-03-15T03:00:00Z'));

        expect(crear).toHaveBeenCalledTimes(1);
        expect((crear.calls.mostRecent().args[0] as Blob).size).toBeGreaterThan(0);
        expect(clics.length).toBe(1);
        expect(clics[0].download).toBe('back-orders-2026-03-14.xlsx');
        expect(clics[0].href).toContain('blob:prueba');
        expect(document.body.contains(clics[0])).toBeFalse();
    });

    it('El_nombre_del_archivo_lleva_la_fecha', () => {
        expect(servicio.nombreArchivo('2026-12-21')).toBe('back-orders-2026-12-21.xlsx');
    });
});
