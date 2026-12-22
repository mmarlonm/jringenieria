import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ReportExistenciasTablerosDashboardComponent } from './dashboard.component';
import { ReportExistenciasTablerosService } from '../report-existencias-tableros.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** Al cambiar Física ↔ Moral la tabla debe traer los datos de esa razón social sin tener que dar «Consultar». */
describe('Existencias de tableros — cambio de razón social', () => {
    let fixture: ComponentFixture<ReportExistenciasTablerosDashboardComponent>;
    let componente: ReportExistenciasTablerosDashboardComponent;
    let servicio: jasmine.SpyObj<ReportExistenciasTablerosService>;

    const t = (codigo: string, qro: number): any =>
        ({ codigoProducto: codigo, nombreProducto: `Tablero ${codigo}`, marca: 'M', linea: 'L', tablerO_QRO: qro, tablerO_PACH: 0, tablerO_PUE: 0, ciat: 0, totaL_TABLEROS: qro });

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        spyOn(console, 'log');
        servicio = jasmine.createSpyObj('ReportExistenciasTablerosService', ['getExistenciasTableros']);
        servicio.getExistenciasTableros.and.callFake((_f: Date | null, esMoral: boolean) =>
            of(esMoral ? [t('M1', 5)] : [t('F1', 10), t('F2', 20)]));
        await TestBed.configureTestingModule({
            imports: [ReportExistenciasTablerosDashboardComponent, NoopAnimationsModule],
            providers: [
                { provide: ReportExistenciasTablerosService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportExistenciasTablerosDashboardComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', async () => {
        expect(servicio.getExistenciasTableros).toHaveBeenCalledTimes(1);
        const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
        await select.open();
        await select.clickOptions({ text: 'Moral' });
        expect(servicio.getExistenciasTableros).toHaveBeenCalledTimes(2);
        expect(servicio.getExistenciasTableros.calls.mostRecent().args[1]).toBe(true);
        expect(componente.dataSource.data.map((f: any) => f.codigoProducto)).toEqual(['M1']);
    });
});
