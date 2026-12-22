import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ReportProductExistenceDashboardComponent } from './dashboard.component';
import { ReportProductExistenceService } from '../report-product-existence.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** Al cambiar Física ↔ Moral la tabla debe traer los datos de esa razón social sin tener que dar «Consultar». */
describe('Existencias por sucursal — cambio de razón social', () => {
    let fixture: ComponentFixture<ReportProductExistenceDashboardComponent>;
    let componente: ReportProductExistenceDashboardComponent;
    let servicio: jasmine.SpyObj<ReportProductExistenceService>;
    let excel: jasmine.SpyObj<CommonExcelExportService>;

    const p = (codigo: string, qro: number): any =>
        ({ codigoProducto: codigo, nombreProducto: `Producto ${codigo}`, marca: 'M', linea: 'L', qro, pach: 0, pue: 0, total: qro });
    const FISICA = [p('F1', 10), p('F2', 20)];
    const MORAL = [p('M1', 5)];

    async function elegirRazonSocial(texto: string): Promise<void> {
        const loader = TestbedHarnessEnvironment.loader(fixture);
        const select = await loader.getHarness(MatSelectHarness);
        await select.open();
        await select.clickOptions({ text: texto });
    }

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        servicio = jasmine.createSpyObj('ReportProductExistenceService', ['getExistenciasPorSucursal']);
        servicio.getExistenciasPorSucursal.and.callFake((_f: Date | null, esMoral: boolean) => of(esMoral ? MORAL : FISICA));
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
        fixture.detectChanges();
    });

    it('al_abrir_consulta_la_fisica', () => {
        expect(servicio.getExistenciasPorSucursal).toHaveBeenCalledTimes(1);
        expect(servicio.getExistenciasPorSucursal.calls.mostRecent().args[1]).toBe(false);
        expect(componente.dataSource.data.length).toBe(2);
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', async () => {
        await elegirRazonSocial('Moral');
        expect(servicio.getExistenciasPorSucursal).toHaveBeenCalledTimes(2);
        expect(servicio.getExistenciasPorSucursal.calls.mostRecent().args[1]).toBe(true);
    });

    it('la_tabla_y_los_totales_pasan_a_los_datos_de_la_otra_razon_social', async () => {
        await elegirRazonSocial('Moral');
        expect(componente.dataSource.data.map(f => f.codigoProducto)).toEqual(['M1']);
        expect(componente.totalQRO).toBe(5);
    });

    it('al_volver_a_fisica_regresan_los_datos_de_la_fisica', async () => {
        await elegirRazonSocial('Moral');
        await elegirRazonSocial('Física');
        expect(servicio.getExistenciasPorSucursal.calls.mostRecent().args[1]).toBe(false);
        expect(componente.dataSource.data.map(f => f.codigoProducto)).toEqual(['F1', 'F2']);
    });

    it('el_excel_dice_la_razon_social_que_se_ve_en_la_tabla', async () => {
        await elegirRazonSocial('Moral');
        await componente.exportarExcel();
        const opciones = excel.exportTableToExcel.calls.mostRecent().args[3] as any;
        expect(opciones.celdas.C3).toBe('Moral');
    });
});
