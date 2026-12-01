import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ReportVentasDashboardComponent } from './dashboard.component';
import { ReportVentasService } from '../report-ventas.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { ChatIaService } from 'app/core/services/chat-ia.service';

/** El selector «Sin IVA | Con IVA» montado en la pantalla real del Reporte de Ventas. */
describe('Reporte de Ventas — selector de IVA en pantalla', () => {
    let fixture: ComponentFixture<ReportVentasDashboardComponent>;
    let c: ReportVentasDashboardComponent;
    const el = () => fixture.nativeElement as HTMLElement;

    const respuesta = {
        kpis: { totalVentas: 1160, utilidadBruta: 1000, totalFacturas: 2, totalClientes: 1, ventaPromedio: 580 },
        ventasPorMes: [{ anio: 2026, mes: 1, periodo: 'Actual', totalMes: 1160 }],
        topProductos: [{ codigoProducto: 'C1', producto: 'Cable', cantidadVendida: 10, totalVendido: 1000 }],
        topClientes: [{ cliente: 'Alfa', totalComprado: 1160 }],
        topVendedores: [{ vendedor: 'Ana Pérez', totalVendido: 1160 }],
        ventasPorClasificacion: [{ marca: 'WEG', linea: 'Motores', totalVendido: 1160, cantidadVendida: 10 }],
        desglosePorSucursal: [],
        detalle: [
            { documentoId: 1, fecha: '2026-01-10T00:00:00', sucursal: 'PACHUCA', folio: '1', totalDocumento: 1160, netoDocumento: 1000, cliente: 'Alfa', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 10, precio: 100, netoMovimiento: 1000 }
        ],
        metaAnual: 0,
        metaMes: 0
    };

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportVentasService', ['getDashboardVentas', 'generarReporteIA']);
        servicio.getDashboardVentas.and.returnValue(of(respuesta));
        await TestBed.configureTestingModule({
            imports: [ReportVentasDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) },
                { provide: ChatIaService, useValue: jasmine.createSpyObj('Chat', ['setContext', 'clearContext']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasDashboardComponent);
        c = fixture.componentInstance;
    });

    function principales(): string[] {
        return Array.from(el().querySelectorAll('[data-testid="monto-principal"]')).map((x) => x.textContent!.trim());
    }

    it('Al_elegir_Sin_IVA_cambian_las_tarjetas_y_las_graficas', fakeAsync(() => {
        fixture.detectChanges(); // ngOnInit -> consultar
        tick(400);
        fixture.detectChanges();

        const selector = el().querySelector('[data-testid="selector-iva"]');
        expect(selector).withContext('el selector debe estar en pantalla').toBeTruthy();
        expect(principales()[0]).withContext('Ventas Totales con IVA').toContain('1,160.00');

        const graficas = spyOn<any>(c, 'mapearGraficas').and.callThrough();
        (el().querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(c.modoIva).toBe('sin');
        expect(principales()[0]).withContext('Ventas Totales sin IVA').toContain('1,000.00');
        expect(graficas).toHaveBeenCalled();
        const datos = graficas.calls.mostRecent().args[0] as any;
        expect(datos.ventasPorMes[0].totalMes).toBeCloseTo(1000, 2);
        expect(datos.topVendedores[0].totalVendido).toBeCloseTo(1000, 2);
        // las gráficas reprograman temporizadores: se vacían con un límite alto
        flush(2000);
        discardPeriodicTasks();
    }));
});
