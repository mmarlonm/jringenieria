import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CommonExcelExportService } from './common-excel-export.service';

/**
 * Exportación a Excel con la plantilla «Reporte de Gastos».
 * Se usa una plantilla sintética con las mismas manías que la real: textos de ejemplo,
 * título combinado B1:N1, cebra solo en las filas 7–69, encabezados azules hasta N y un
 * nombre definido que apunta a la hoja con su nombre original.
 */
describe('CommonExcelExportService — plantilla de reportes', () => {
    let servicio: CommonExcelExportService;
    let http: HttpTestingController;
    let plantilla: ArrayBuffer;
    let ExcelJS: any;

    const AZUL = 'FF1F4E79';
    const BLANCO = 'FFFFFFFF';
    const GRIS = 'FFF2F5F8';

    async function crearPlantilla(): Promise<ArrayBuffer> {
        const modulo: any = await import('exceljs');
        ExcelJS = modulo.default ?? modulo;
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Reporte de Gastos');
        ws.mergeCells('B1:N1');
        ws.getCell('B1').value = 'JR INGENIERÍA ELECTRICA — REPORTE DE GASTOS (un título largo que infla las columnas combinadas)';
        ws.getCell('B3').value = 'Proyecto';
        ws.getCell('C3').value = 'los peines electricos';
        ws.getCell('D3').value = 'Periodo del Reporte:';
        ws.getCell('H3').value = '12-03-2025 al 13-06-2026';
        ws.getCell('B4').value = 'No. de integrantes del equipo';
        ws.getCell('D4').value = 'No. de reporte:';
        ws.getCell('H4').value = '2026-06';
        const letras = 'BCDEFGHIJKLMN'.split('');
        letras.forEach(l => {
            ws.getCell(`${l}6`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
        });
        for (let r = 7; r <= 69; r++) {
            letras.forEach(l => {
                ws.getCell(`${l}${r}`).fill = {
                    type: 'pattern', pattern: 'solid', fgColor: { argb: r % 2 === 1 ? BLANCO : GRIS }
                };
                ws.getCell(`${l}${r}`).font = { name: 'Arial', size: 10 };
            });
        }
        wb.definedNames.add("'Reporte de Gastos'!$B$6:$N$69", '_xlnm._FilterDatabase');
        // writeBuffer devuelve un Uint8Array y el mock de HTTP exige un ArrayBuffer exacto
        const bytes = new Uint8Array((await wb.xlsx.writeBuffer()) as any);
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    }

    /** Ejecuta la exportación y devuelve el libro resultante ya leído. */
    async function exportar(headers: string[], rows: any[][], opciones?: any): Promise<any> {
        let blob: Blob | undefined;
        spyOn(servicio as any, '_descargar').and.callFake((b: Blob) => { blob = b; });
        const promesa = opciones === undefined
            ? servicio.exportTableToExcel('Existencias_Sucursales', headers, rows)
            : servicio.exportTableToExcel('Existencias_Sucursales', headers, rows, opciones);
        http.expectOne(r => r.url.endsWith('assets/templates/template_excel.xlsx')).flush(plantilla);
        await promesa;
        const salida = new ExcelJS.Workbook();
        await salida.xlsx.load(await blob!.arrayBuffer());
        return salida;
    }

    const filas = (n: number) => Array.from({ length: n }, (_, i) =>
        [` COD${i}`, 'ARGOS', 'TUBERIA', 'COPLE DE PVC LIGERO 1" ARGOS NUMERO ' + i, 1500, 20, 0, 0, 1520]);
    const CABECERAS = ['Código', 'Marca', 'Línea', 'Producto', 'QRO', 'PCH', 'PUE', 'CIAT', 'Total'];

    beforeAll(async () => {
        plantilla = await crearPlantilla();
    }, 120000);

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        servicio = TestBed.inject(CommonExcelExportService);
        http = TestBed.inject(HttpTestingController);
    });

    it('no_deja_los_textos_de_ejemplo_de_la_plantilla', async () => {
        const wb = await exportar(CABECERAS, filas(3));
        const hoja = wb.worksheets[0];
        expect(hoja.getCell('C3').value ?? '').toBe('');
        expect(hoja.getCell('H3').value ?? '').toBe('');
        expect(hoja.getCell('H4').value ?? '').toBe('');
    }, 120000);

    it('rellena_las_celdas_de_cabecera_que_pide_el_reporte', async () => {
        const wb = await exportar(CABECERAS, filas(3), {
            celdas: { B3: 'Razón social', C3: 'Física', D3: 'Fecha de corte:', H3: '22/12/2026', B4: '', D4: '' }
        });
        const hoja = wb.worksheets[0];
        expect(hoja.getCell('B3').value).toBe('Razón social');
        expect(hoja.getCell('C3').value).toBe('Física');
        expect(hoja.getCell('D3').value).toBe('Fecha de corte:');
        expect(hoja.getCell('H3').value).toBe('22/12/2026');
        expect(hoja.getCell('B4').value ?? '').toBe('');
        expect(hoja.getCell('D4').value ?? '').toBe('');
    }, 120000);

    it('sin_opciones_una_columna_Total_sigue_en_moneda_y_las_demas_en_general', async () => {
        // Lo usan 10 reportes de dinero: la regla por nombre de columna no cambia
        const wb = await exportar(CABECERAS, filas(2));
        const hoja = wb.worksheets[0];
        expect(hoja.getCell('J7').numFmt).toBe('$#,##0.00');
        // «General» no se escribe en el archivo: al leerlo vuelve sin formato (y, sobre todo, ya no en pesos)
        expect(hoja.getCell('F7').numFmt ?? 'General').toBe('General');
        expect(hoja.getCell('I7').numFmt ?? 'General').toBe('General');   // CIAT compartía el estilo de Total
    }, 120000);

    it('el_formato_por_columna_manda_sobre_el_nombre_de_la_columna', async () => {
        const cantidad = '#,##0.00;[Red]-#,##0.00';
        const wb = await exportar(CABECERAS, filas(2), {
            formatos: [undefined, undefined, undefined, undefined, cantidad, cantidad, cantidad, cantidad, cantidad]
        });
        const hoja = wb.worksheets[0];
        expect(hoja.getCell('J7').numFmt).toBe(cantidad);   // «Total» ya no sale como $
        expect(hoja.getCell('F7').numFmt).toBe(cantidad);
        expect(hoja.getCell('B7').value).toBe(' COD0');     // el código no se toca
    }, 120000);

    it('todas_las_filas_llevan_el_mismo_estilo_y_la_cebra_sigue_pasada_la_fila_69', async () => {
        const wb = await exportar(CABECERAS, filas(120));
        const hoja = wb.worksheets[0];
        [0, 1, 62, 63, 64, 65, 100, 101].forEach(i => {
            const celda = hoja.getCell(`E${7 + i}`);
            expect(celda.fill?.fgColor?.argb).withContext(`relleno de la fila ${7 + i}`).toBe(i % 2 === 0 ? BLANCO : GRIS);
            expect(celda.font?.name).withContext(`fuente de la fila ${7 + i}`).toBe('Arial');
            expect(celda.font?.size).withContext(`tamaño de la fila ${7 + i}`).toBe(10);
        });
    }, 120000);

    it('el_ancho_de_las_columnas_sale_de_la_tabla_y_no_del_titulo_combinado', async () => {
        const wb = await exportar(CABECERAS, filas(10));
        const hoja = wb.worksheets[0];
        expect(hoja.getColumn(6).width).withContext('QRO').toBeLessThan(20);
        expect(hoja.getColumn(10).width).withContext('Total').toBeLessThan(20);
        expect(hoja.getColumn(5).width).withContext('Producto').toBeGreaterThan(30);
    }, 120000);

    it('no_quedan_encabezados_ni_rayas_de_la_plantilla_a_la_derecha_de_la_tabla', async () => {
        const wb = await exportar(CABECERAS, filas(10));
        const hoja = wb.worksheets[0];
        ['K6', 'L6', 'N6', 'K7', 'M8', 'N16'].forEach(a => {
            expect(hoja.getCell(a).fill?.fgColor?.argb).withContext(a).toBeUndefined();
        });
        expect(hoja.getCell('J6').fill?.fgColor?.argb).toBe(AZUL);   // el último encabezado real sigue azul
    }, 120000);

    it('no_arrastra_el_nombre_definido_que_apunta_a_la_hoja_con_su_nombre_viejo', async () => {
        const wb = await exportar(CABECERAS, filas(3));
        expect(wb.definedNames.model.length).toBe(0);
    }, 120000);
});
