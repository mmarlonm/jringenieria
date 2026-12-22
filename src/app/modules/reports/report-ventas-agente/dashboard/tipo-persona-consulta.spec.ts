import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasAgenteDashboardComponent } from './dashboard.component';
import { ReportVentasAgenteService } from '../report-ventas-agente.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { elegirOpcion } from '../../testing/elegir-opcion';

/** Al cambiar el tipo de persona (Física ↔ Moral) el reporte debe consultar de nuevo sin dar «Consultar». */
describe('Reporte de ventas por agente — cambio de tipo de persona', () => {
    let fixture: ComponentFixture<ReportVentasAgenteDashboardComponent>;
    let servicio: jasmine.SpyObj<ReportVentasAgenteService>;

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        servicio = jasmine.createSpyObj('ReportVentasAgenteService', ['getDashboardVentasAgente', 'getAgentes']);
        servicio.getDashboardVentasAgente.and.returnValue(of(null) as any);
        servicio.getAgentes.and.returnValue(of([]) as any);
        await TestBed.configureTestingModule({
            imports: [ReportVentasAgenteDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasAgenteService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasAgenteDashboardComponent);
    });

    it('al_elegir_moral_consulta_de_nuevo_con_moral_sin_dar_consultar', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
        const antes = servicio.getDashboardVentasAgente.calls.count();

        elegirOpcion(fixture, 'Tipo de persona', /moral/i);
        tick(400);

        expect(servicio.getDashboardVentasAgente.calls.count()).toBe(antes + 1);
        expect(servicio.getDashboardVentasAgente.calls.mostRecent().args[4]).toEqual(2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
