import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ReportProductExistenceDashboardComponent } from './dashboard.component';
import { ReportProductExistenceService } from '../report-product-existence.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/**
 * Excel de «Existencias por Sucursal»: debe salir lo que se ve en pantalla (filtro y orden),
 * las existencias como cantidades (no como pesos) y la cabecera con el corte con que se consultó.
 */
describe('Existencias por sucursal — exportación a Excel', () => {
    let fixture: ComponentFixture<ReportProductExistenceDashboardComponent>;
    let componente: ReportProductExistenceDashboardComponent;
    let excel: jasmine.SpyObj<CommonExcelExportService>;

    const p = (codigo: string, nombre: string, marca: string, linea: string, qro: number, pach: number, pue: number) =>
        ({ codigoProducto: codigo, nombreProducto: nombre, marca, linea, qro, pach, pue, total: qro + pach + pue });

    const DATOS = [
        p('A1', 'COPLE PVC', 'ARGOS', 'TUBERIA', 5, 0, 0),
        p('B2', 'CABLE 12', 'CONDUMEX', 'CABLE', 100, 20, 0),
        p('C3', 'CODO PVC', 'ARGOS', 'TUBERIA', 40, 10, 0),
        p('D4', 'INTERRUPTOR', 'SQUARE D', 'CONTROL', 1, 2, 3)
    ];

    const CANTIDAD = '#,##0.00;[Red]-#,##0.00';

    /** Dispara la exportación y devuelve los argumentos con que se llamó al servicio de Excel. */
    async function exportar() {
        await componente.exportarExcel();
        const [nombre, headers, rows, opciones] = excel.exportTableToExcel.calls.mostRecent().args as any[];
        return { nombre, headers, rows: rows as any[][], opciones: opciones ?? {} };
    }

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportProductExistenceService', ['getExistenciasPorSucursal']);
        servicio.getExistenciasPorSucursal.and.returnValue(of(DATOS));
        excel = jasmine.createSpyObj('CommonExcelExportService', ['exportTableToExcel']);
        excel.exportTableToExcel.and.returnValue(Promise.resolve());
        await TestBed.configureTestingModule({
            imports: [ReportProductExistenceDashboardComponent, NoopAnimationsModule],
            providers: [
                { provide: ReportProductExistenceService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: excel }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportProductExistenceDashboardComponent);
        componente = fixture.componentInstance;
        componente.fechaCorte = new Date(2026, 11, 22);
        fixture.detectChanges();
    });

    it('exporta_con_los_encabezados_y_las_columnas_de_la_pantalla', async () => {
        const { nombre, headers, rows } = await exportar();
        expect(nombre).toBe('Existencias_Sucursales');
        expect(headers).toEqual(['Código', 'Marca', 'Línea', 'Producto', 'QRO', 'PCH', 'PUE', 'CIAT', 'Total']);
        expect(rows.length).toBe(4);
        expect(rows[0]).toEqual(['B2', 'CONDUMEX', 'CABLE', 'CABLE 12', 100, 20, 0, 0, 120]);
    });

    it('sale_en_el_orden_de_la_tabla_por_defecto_que_es_el_total_de_mayor_a_menor', async () => {
        const { rows } = await exportar();
        expect(rows.map(r => r[0])).toEqual(['B2', 'C3', 'D4', 'A1']);
    });

    it('exporta_solo_lo_que_deja_el_filtro', async () => {
        componente.filtroTexto = 'argos';
        componente.aplicarFiltro();
        const { rows } = await exportar();
        expect(rows.map(r => r[0])).toEqual(['C3', 'A1']);   // sigue el orden de la tabla: total de mayor a menor
    });

    it('exporta_solo_los_codigos_pegados', async () => {
        componente.filtroCodes = 'D4,B2';
        componente.aplicarFiltro();
        const { rows } = await exportar();
        expect(rows.map(r => r[0]).sort()).toEqual(['B2', 'D4']);
    });

    it('exporta_en_el_orden_que_tiene_la_tabla', async () => {
        componente.sort.active = 'qro';
        componente.sort.direction = 'desc';
        const { rows } = await exportar();
        expect(rows.map(r => r[0])).toEqual(['B2', 'C3', 'A1', 'D4']);
    });

    it('las_existencias_salen_como_cantidades_y_no_como_pesos', async () => {
        const { opciones } = await exportar();
        // Cuatro textos sin formato y cinco cantidades (QRO, PCH, PUE, CIAT y Total)
        expect(opciones.formatos).toEqual([undefined, undefined, undefined, undefined, CANTIDAD, CANTIDAD, CANTIDAD, CANTIDAD, CANTIDAD]);
    });

    it('la_cabecera_trae_la_razon_social_y_el_corte_con_que_se_consulto', async () => {
        // Se cambian los controles sin volver a consultar: el archivo debe seguir diciendo lo de los datos que trae
        componente.esMoral = true;
        componente.fechaCorte = new Date(2027, 0, 1);
        const { opciones } = await exportar();
        expect(opciones.celdas.B3).toBe('Razón social');
        expect(opciones.celdas.C3).toBe('Física');
        expect(opciones.celdas.D3).toBe('Fecha de corte:');
        expect(opciones.celdas.H3).toBe('22/12/2026');
    });

    it('la_cabecera_describe_el_filtro_y_cuantos_productos_salen', async () => {
        let { opciones } = await exportar();
        expect(opciones.celdas.C4).toBe('Sin filtro');
        expect(opciones.celdas.H4).toBe('4');

        componente.filtroTexto = 'argos';
        componente.aplicarFiltro();
        ({ opciones } = await exportar());
        expect(opciones.celdas.C4).toBe('argos');
        expect(opciones.celdas.H4).toBe('2');

        componente.filtroTexto = '';
        componente.filtroCodes = 'D4,B2,A1';
        componente.aplicarFiltro();
        ({ opciones } = await exportar());
        expect(opciones.celdas.C4).toBe('Códigos pegados (3)');
        expect(opciones.celdas.H4).toBe('3');
    });

    it('sin_productos_no_exporta', async () => {
        componente.dataSource.data = [];
        await componente.exportarExcel();
        expect(excel.exportTableToExcel).not.toHaveBeenCalled();
    });

    it('si_el_filtro_no_deja_ningun_producto_no_genera_un_archivo_vacio', async () => {
        componente.filtroTexto = 'no-existe-este-producto';
        componente.aplicarFiltro();
        await componente.exportarExcel();
        expect(excel.exportTableToExcel).not.toHaveBeenCalled();
    });

    it('si_falla_la_exportacion_lo_registra_y_no_revienta', async () => {
        excel.exportTableToExcel.and.returnValue(Promise.reject(new Error('plantilla no disponible')));
        const error = spyOn(console, 'error');
        await expectAsync(componente.exportarExcel()).toBeResolved();
        expect(error).toHaveBeenCalled();
    });
});
