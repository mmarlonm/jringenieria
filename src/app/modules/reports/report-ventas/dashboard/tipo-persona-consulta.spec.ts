import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasDashboardComponent } from './dashboard.component';
import { ReportVentasService } from '../report-ventas.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { elegirOpcion } from '../../testing/elegir-opcion';
import { ChatIaService } from 'app/core/services/chat-ia.service';

/** Al cambiar el tipo de persona (Física ↔ Moral) el reporte debe consultar de nuevo sin dar «Consultar». */
describe('Reporte de ventas — cambio de tipo de persona', () => {
    let fixture: ComponentFixture<ReportVentasDashboardComponent>;
    let servicio: jasmine.SpyObj<ReportVentasService>;

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        servicio = jasmine.createSpyObj('ReportVentasService', ['getDashboardVentas', 'generarReporteIA']);
        servicio.getDashboardVentas.and.returnValue(of(null) as any);
        await TestBed.configureTestingModule({
            imports: [ReportVentasDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) },
                { provide: ChatIaService, useValue: jasmine.createSpyObj('Chat', ['setContext', 'clearContext']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasDashboardComponent);
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
        const antes = servicio.getDashboardVentas.calls.count();

        elegirOpcion(fixture, 'Tipo de persona', /moral/i);
        tick(400);

        expect(servicio.getDashboardVentas.calls.count()).toBe(antes + 1);
        expect(servicio.getDashboardVentas.calls.mostRecent().args[3]).toEqual('2');
        flush(2000);
        discardPeriodicTasks();
    }));
});
