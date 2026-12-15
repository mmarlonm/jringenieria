import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import * as Highcharts from 'highcharts';
import { ReportVentasAgenteDashboardComponent } from './dashboard.component';
import { ReportVentasAgenteService } from '../report-ventas-agente.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** Modificaciones del CEO (14-dic-2026), punto 2: dona de ventas por cliente. */
describe('Reporte de ventas por agente — dona de ventas por cliente', () => {
    let fixture: ComponentFixture<ReportVentasAgenteDashboardComponent>;
    let c: ReportVentasAgenteDashboardComponent;

    const respuesta = {
        kpis: { totalVentas: 1160, utilidadBruta: 1000, totalFacturas: 2, totalClientes: 2, ventaPromedio: 580 },
        ventasPorMes: [{ anio: 2026, mes: 1, periodo: 'Actual', totalMes: 1160, metaMes: 0 }],
        topProductos: [],
        topClientes: [{ cliente: 'Alfa', totalComprado: 580 }, { cliente: 'Beta', totalComprado: 580 }],
        topVendedores: [{ vendedor: 'Ana Pérez', totalVendido: 1160 }],
        ventasPorClasificacion: [],
        desglosePorSucursal: [],
        detalle: [
            { documentoId: 1, fecha: '2026-01-10T00:00:00', sucursal: 'PACHUCA', folio: '1', totalDocumento: 580, netoDocumento: 500, cliente: 'Alfa', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 1, precio: 500, netoMovimiento: 500 }
        ],
        metaAnual: 0, metaMes: 0
    };

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportVentasAgenteService', ['getDashboardVentasAgente', 'getAgentes']);
        servicio.getDashboardVentasAgente.and.returnValue(of(respuesta));
        servicio.getAgentes.and.returnValue(of([]));
        await TestBed.configureTestingModule({
            imports: [ReportVentasAgenteDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasAgenteService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasAgenteDashboardComponent);
        c = fixture.componentInstance;
    });

    const grafica = () => (Highcharts as any).charts.filter((x: any) => x && x.renderTo?.id === 'chartTopClientes').pop();

    it('Dibuja_una_dona_con_un_segmento_por_cliente_y_sigue_el_selector_de_IVA', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();

        const g = grafica();
        expect(g).withContext('la dona de clientes debe existir').toBeTruthy();
        expect(g.series[0].type).toBe('pie');
        expect(g.series[0].options.innerSize).toBe('65%');
        expect(g.series[0].data.map((p: any) => p.name)).toEqual(['Alfa', 'Beta']);
        expect(g.series[0].data[0].y).toBeCloseTo(580, 2);
        expect(g.series[0].data[0].percentage).toBeCloseTo(50, 2);

        (fixture.nativeElement.querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(grafica().series[0].data[0].y).toBeCloseTo(500, 2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
