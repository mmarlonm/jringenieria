import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasAgenteDashboardComponent } from './dashboard.component';
import { ReportVentasAgenteService } from '../report-ventas-agente.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** Modificaciones del CEO (14-dic-2026), punto 1: la barra de progreso debe seguir el selector Sin IVA | Con IVA. */
describe('Reporte de ventas por agente — barra de progreso y selector de IVA', () => {
    let fixture: ComponentFixture<ReportVentasAgenteDashboardComponent>;
    let c: ReportVentasAgenteDashboardComponent;

    // factor del periodo = 1160 / 1000 = 1.16; las metas están SIN IVA
    const respuesta = {
        kpis: { totalVentas: 1160, utilidadBruta: 1000, totalFacturas: 2, totalClientes: 1, ventaPromedio: 580 },
        ventasPorMes: [
            { anio: 2026, mes: 1, periodo: 'Actual', totalMes: 580, metaMes: 400 },
            { anio: 2026, mes: 2, periodo: 'Actual', totalMes: 580, metaMes: 400 }
        ],
        topProductos: [],
        topClientes: [{ cliente: 'Alfa', totalComprado: 1160 }],
        topVendedores: [{ vendedor: 'Ana Pérez', totalVendido: 1160 }],
        ventasPorClasificacion: [],
        desglosePorSucursal: [],
        detalle: [
            { documentoId: 1, fecha: '2026-01-10T00:00:00', sucursal: 'PACHUCA', folio: '1', totalDocumento: 1160, netoDocumento: 1000, cliente: 'Alfa', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 10, precio: 100, netoMovimiento: 1000 }
        ],
        metaAnual: 2000,
        metaMes: 800,
        ventasAnual: 1160
    };

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportVentasAgenteService', ['getDashboardVentasAgente', 'getAgentes']);
        servicio.getDashboardVentasAgente.and.returnValue(of(respuesta));
        servicio.getAgentes.and.returnValue(of([{ agenteId: 7, nombreAgente: 'Ana Pérez' }]));
        await TestBed.configureTestingModule({
            imports: [ReportVentasAgenteDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasAgenteService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasAgenteDashboardComponent);
        c = fixture.componentInstance;
        c.agenteSeleccionado = 7;
    });

    it('Al_elegir_Sin_IVA_la_barra_muestra_los_montos_sin_IVA_y_el_porcentaje_no_cambia', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();

        // Con IVA: ventas y meta en base con IVA (la meta se escala con el factor del periodo)
        expect(c.ventasAnual).toBeCloseTo(1160, 2);
        expect(c.metaAnualMostrada).toBeCloseTo(2320, 2);
        expect(c.segmentosMeses[0].totalVendido).toBeCloseTo(580, 2);
        expect(c.segmentosMeses[0].metaMensual).toBeCloseTo(464, 2);
        const porcentajeCon = c.porcentajeMetaAnual;
        const anchoCon = c.segmentosMeses[0].anchoPorcentaje;

        (fixture.nativeElement.querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(c.modoIva).toBe('sin');
        expect(c.ventasAnual).toBeCloseTo(1000, 2);
        expect(c.metaAnualMostrada).toBeCloseTo(2000, 2);
        expect(c.segmentosMeses[0].totalVendido).toBeCloseTo(500, 2);
        expect(c.segmentosMeses[0].metaMensual).toBeCloseTo(400, 2);
        // la meta es sin IVA: el avance real (50 %) es el mismo en ambos modos
        expect(c.porcentajeMetaAnual).toBeCloseTo(50, 2);
        expect(c.porcentajeMetaAnual).toBeCloseTo(porcentajeCon, 2);
        expect(c.segmentosMeses[0].anchoPorcentaje).toBeCloseTo(anchoCon, 2);

        const texto = (fixture.nativeElement as HTMLElement).textContent!;
        expect(texto).toContain('1,000.00');

        flush(2000);
        discardPeriodicTasks();
    }));

    it('La_barra_no_compara_ventas_con_IVA_contra_una_meta_sin_IVA', fakeAsync(() => {
        fixture.detectChanges();
        tick(400);
        // 1,160 con IVA contra meta 2,000 sin IVA daba 58 %; lo real es 1,000 / 2,000 = 50 %
        expect(c.porcentajeMetaAnual).toBeCloseTo(50, 2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
