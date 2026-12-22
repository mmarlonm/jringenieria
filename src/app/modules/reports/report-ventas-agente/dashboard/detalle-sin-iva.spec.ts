import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasAgenteDashboardComponent } from './dashboard.component';
import { ReportVentasAgenteService } from '../report-ventas-agente.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/**
 * 22-dic-2026: en el detalle de ventas por agente el «sin IVA» salía en $0.00 en todas las sucursales, porque el API
 * mandaba netoDocumento en 0 (el lector de este reporte nunca lo leía). Sin el neto real, el sin IVA se calcula al
 * 16 % y se marca con «≈»; con el neto real se muestra exacto.
 */
describe('Reporte de ventas por agente — importe sin IVA del detalle', () => {
    let fixture: ComponentFixture<ReportVentasAgenteDashboardComponent>;
    let c: ReportVentasAgenteDashboardComponent;
    let detalleActual: any[] = [];

    const fila = (folio: string, totalDocumento: number, netoDocumento: number | null | undefined) => ({
        documentoId: 1, fecha: '2026-12-21T00:00:00', sucursal: 'Factura PACHUCA (SANTA JULIA)', folio,
        totalDocumento, netoDocumento, cliente: 'GRUPO MARPA IT', vendedor: 'Luis Damián', producto: 'Cable',
        cantidad: 1, precio: 100, netoMovimiento: 100
    });

    const respuesta = () => ({
        kpis: { totalVentas: 1160, utilidadBruta: 1000, totalFacturas: 1, totalClientes: 1, ventaPromedio: 1160 },
        ventasPorMes: [], topProductos: [], topClientes: [], topVendedores: [], ventasPorClasificacion: [],
        desglosePorSucursal: [], detalle: detalleActual, metaAnual: 0, metaMes: 0, ventasAnual: 0
    });

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        detalleActual = [];
        const servicio = jasmine.createSpyObj('ReportVentasAgenteService', ['getDashboardVentasAgente', 'getAgentes']);
        servicio.getDashboardVentasAgente.and.callFake(() => of(respuesta()));
        servicio.getAgentes.and.returnValue(of([{ agenteId: 7, nombreAgente: 'Luis Damián' }]));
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

    const texto = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

    /** Importes de la fila del detalle con ese folio: el grande y el pequeño. */
    function importes(folio: string): { principal: string; secundario: string; clasePrincipal: string } {
        const tr = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('table tbody tr'))
            .find(f => (f.textContent ?? '').includes(folio)) as HTMLElement;
        expect(tr).withContext(`no hay fila con el folio ${folio}`).toBeTruthy();
        const principal = tr.querySelector('[data-testid="monto-principal"]');
        return {
            principal: texto(principal),
            secundario: texto(tr.querySelector('[data-testid="monto-secundario"]')),
            clasePrincipal: (principal as HTMLElement).className
        };
    }

    function abrir(): void {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
    }

    function cerrar(): void {
        flush(2000);
        discardPeriodicTasks();
    }

    function elegirSinIva(): void {
        (fixture.nativeElement.querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();
    }

    it('Con_neto_en_cero_del_API_el_sin_IVA_se_calcula_al_16_por_ciento_y_se_marca_aproximado', fakeAsync(() => {
        detalleActual = [fila('2692', 1160, 0)];
        abrir();
        elegirSinIva();

        const m = importes('2692');
        expect(m.principal).toBe('≈ $1,000.00');
        expect(m.secundario).toContain('con IVA');
        expect(m.secundario).toContain('$1,160.00');
        expect(m.secundario).not.toContain('≈');
        cerrar();
    }));

    it('Sin_neto_en_la_respuesta_tambien_se_calcula_y_se_marca_aproximado', fakeAsync(() => {
        detalleActual = [fila('2692', 1160, null), fila('2693', 580, undefined)];
        abrir();
        elegirSinIva();

        expect(importes('2692').principal).toBe('≈ $1,000.00');
        expect(importes('2693').principal).toBe('≈ $500.00');
        cerrar();
    }));

    it('Con_el_neto_real_del_API_se_muestra_exacto_y_sin_marca', fakeAsync(() => {
        detalleActual = [fila('2692', 1160, 1000)];
        abrir();
        elegirSinIva();

        const m = importes('2692');
        expect(m.principal).toBe('$1,000.00');
        expect(m.secundario).toContain('$1,160.00');
        expect(m.principal).not.toContain('≈');
        expect(m.secundario).not.toContain('≈');
        cerrar();
    }));

    it('En_modo_con_IVA_el_total_es_exacto_y_el_sin_IVA_de_abajo_va_aproximado_si_no_hay_neto', fakeAsync(() => {
        detalleActual = [fila('2692', 1160, 0)];
        abrir();

        const m = importes('2692');
        expect(m.principal).toBe('$1,160.00');
        expect(m.secundario).toContain('sin IVA');
        expect(m.secundario).toContain('≈$1,000.00');
        cerrar();
    }));

    it('Una_nota_de_credito_sin_neto_queda_negativa_y_en_rojo', fakeAsync(() => {
        detalleActual = [fila('50', -11363.65, 0)];
        abrir();
        elegirSinIva();

        const m = importes('50');
        expect(m.principal).toBe('≈ -$9,796.25');
        expect(m.clasePrincipal).toContain('text-rose-600');
        cerrar();
    }));

    it('Un_documento_realmente_en_cero_sigue_en_cero_sin_marca', fakeAsync(() => {
        detalleActual = [fila('777', 0, 0)];
        abrir();
        elegirSinIva();

        expect(importes('777').principal).toBe('$0.00');
        cerrar();
    }));
});
