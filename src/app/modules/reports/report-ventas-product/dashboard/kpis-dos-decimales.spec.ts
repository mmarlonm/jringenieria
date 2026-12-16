import { ComponentFixture, TestBed, fakeAsync, flush, tick, discardPeriodicTasks } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasProductDashboardComponent } from './dashboard.component';
import { ReportVentasProductService } from '../report-ventas-product.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** KPIs de los reportes con 2 decimales: «Cantidad Vendida» mostraba 8369.380000000001 (suma de flotantes sin formato). */
describe('Reporte de ventas por producto — KPIs con 2 decimales', () => {
    let fixture: ComponentFixture<ReportVentasProductDashboardComponent>;

    const p = (codigo: string, cantidad: number) => ({
        codigoProducto: codigo, nombreProducto: `Item ${codigo}`, totalVendido: 100, cantidadVendida: cantidad,
        clasificacion: 'Motores', clasificacionPadre: 'WEG', sucursal: 'PACHUCA'
    });

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportVentasProductService', ['getDashboardVentasProduct']);
        // 0.1 + 0.2 + … suma flotantes: el resultado crudo trae una cola larga de decimales
        servicio.getDashboardVentasProduct.and.returnValue(of([p('A', 0.1), p('B', 0.2), p('C', 8369.08), p('D', 3)]));
        await TestBed.configureTestingModule({
            imports: [ReportVentasProductDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasProductService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasProductDashboardComponent);
    });

    it('Cantidad_vendida_se_muestra_con_exactamente_2_decimales', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
        const tarjetas = Array.from(fixture.nativeElement.querySelectorAll('p.text-secondary')) as HTMLElement[];
        const etiqueta = tarjetas.find(t => t.textContent?.trim() === 'Cantidad Vendida')!;
        const valor = (etiqueta.nextElementSibling as HTMLElement).textContent!.trim();
        expect(valor).toBe('8,372.38');
        flush(2000);
        discardPeriodicTasks();
    }));
});
