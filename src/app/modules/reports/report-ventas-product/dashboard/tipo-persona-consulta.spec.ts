import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasProductDashboardComponent } from './dashboard.component';
import { ReportVentasProductService } from '../report-ventas-product.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { elegirOpcion } from '../../testing/elegir-opcion';

/** Al cambiar el tipo de persona (Física ↔ Moral) el reporte debe consultar de nuevo sin dar «Consultar». */
describe('Reporte de ventas por producto — cambio de tipo de persona', () => {
    let fixture: ComponentFixture<ReportVentasProductDashboardComponent>;
    let servicio: jasmine.SpyObj<ReportVentasProductService>;

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        servicio = jasmine.createSpyObj('ReportVentasProductService', ['getDashboardVentasProduct']);
        servicio.getDashboardVentasProduct.and.returnValue(of([]) as any);
        await TestBed.configureTestingModule({
            imports: [ReportVentasProductDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasProductService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasProductDashboardComponent);
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
        const antes = servicio.getDashboardVentasProduct.calls.count();

        elegirOpcion(fixture, 'Tipo persona', /moral/i);
        tick(400);

        expect(servicio.getDashboardVentasProduct.calls.count()).toBe(antes + 1);
        expect(servicio.getDashboardVentasProduct.calls.mostRecent().args[3]).toEqual(2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
