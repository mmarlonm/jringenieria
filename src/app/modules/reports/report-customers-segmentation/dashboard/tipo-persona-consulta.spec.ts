import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportCustomersDashboardComponent } from './dashboard.component';
import { ReportCustomersSegmentationService } from '../report-customers-segmentation.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { elegirOpcion } from '../../testing/elegir-opcion';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

/** Al cambiar el tipo de persona (Física ↔ Moral) el reporte debe consultar de nuevo sin dar «Consultar». */
describe('Segmentación de clientes — cambio de tipo de persona', () => {
    let fixture: ComponentFixture<ReportCustomersDashboardComponent>;
    let servicio: jasmine.SpyObj<ReportCustomersSegmentationService>;

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        servicio = jasmine.createSpyObj('ReportCustomersSegmentationService', ['getDashboardCustomersSegmentation']);
        servicio.getDashboardCustomersSegmentation.and.returnValue(of(null) as any);
        await TestBed.configureTestingModule({
            imports: [ReportCustomersDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportCustomersSegmentationService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) },
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportCustomersDashboardComponent);
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
        const antes = servicio.getDashboardCustomersSegmentation.calls.count();

        elegirOpcion(fixture, 'Empresa', /moral/i);
        tick(400);

        expect(servicio.getDashboardCustomersSegmentation.calls.count()).toBe(antes + 1);
        expect(servicio.getDashboardCustomersSegmentation.calls.mostRecent().args[3]).toEqual(2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
