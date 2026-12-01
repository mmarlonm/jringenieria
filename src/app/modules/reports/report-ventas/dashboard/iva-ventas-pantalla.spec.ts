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
        const etiquetas = () => Array.from(el().querySelectorAll('[data-testid="etiqueta-iva"]')).map((x) => x.textContent!.trim());
        expect(etiquetas()).toContain('con IVA');

        const graficas = spyOn<any>(c, 'mapearGraficas').and.callThrough();
        (el().querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(c.modoIva).toBe('sin');
        expect(principales()[0]).withContext('Ventas Totales sin IVA').toContain('1,000.00');
        expect(etiquetas()).not.toContain('con IVA');
        expect(etiquetas().length).toBeGreaterThan(0);
        expect(c.etiquetaIva).toBe('sin IVA');
        expect(graficas).toHaveBeenCalled();
        const datos = graficas.calls.mostRecent().args[0] as any;
        expect(datos.ventasPorMes[0].totalMes).toBeCloseTo(1000, 2);
        expect(datos.topVendedores[0].totalVendido).toBeCloseTo(1000, 2);
        // las gráficas reprograman temporizadores: se vacían con un límite alto
        flush(2000);
        discardPeriodicTasks();
    }));

    it('Todas_las_sucursales_consolidado_cuadra_con_las_tarjetas_en_ambos_modos', fakeAsync(() => {
        const consolidado = {
            ...respuesta,
            kpis: { totalVentas: 2320, utilidadBruta: 2000, totalFacturas: 3, totalClientes: 2, ventaPromedio: 773.33 },
            // el API mandaba otro desglose (total de factura, sin CIAT): ya no se usa para los importes, solo para las metas
            desglosePorSucursal: [
                { sucursal: 'Pachuca', ventaFisica: 999, ventaMoral: 1, metaAnualSucursal: 1500 },
                { sucursal: 'Puebla', ventaFisica: 1, ventaMoral: 1, metaAnualSucursal: 500 }
            ],
            detalle: [
                { documentoId: 1, fecha: '2026-01-10T00:00:00', sucursal: 'Factura Pachuca (ALMACEN PACHUCA)', folio: '1', totalDocumento: 1160, netoDocumento: 1000, cliente: 'Alfa', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 1, precio: 1000, netoMovimiento: 1000, esMoral: false },
                { documentoId: 2, fecha: '2026-01-11T00:00:00', sucursal: 'Factura Tableros (CIAT)', folio: '2', totalDocumento: 696, netoDocumento: 600, cliente: 'Beta', vendedor: 'Ana Pérez', producto: 'Tablero', cantidad: 1, precio: 600, netoMovimiento: 600, esMoral: true },
                { documentoId: 3, fecha: '2026-01-12T00:00:00', sucursal: 'Factura Puebla (ALMACEN PUEBLA)', folio: '3', totalDocumento: 464, netoDocumento: 400, cliente: 'Beta', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 1, precio: 400, netoMovimiento: 400, esMoral: false }
            ]
        };
        (TestBed.inject(ReportVentasService) as any).getDashboardVentas.and.returnValue(of(consolidado));
        c.esMoral = '3';
        c.sucursal = 'TODAS';
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();

        // en «Con IVA» venta y meta van en la misma base (meta × 1.16); el avance es el mismo
        expect(c.totalVentasGlobal).toBeCloseTo(2320, 2);
        expect(c.totalMetaGlobal).toBeCloseTo(2320, 2);
        expect(c.porcentajeMetaGlobal).toBeCloseTo(100, 2);
        expect(c.segmentosSucursales[0].totalVendido).toBeCloseTo(1600 * 1.16, 2); // Pachuca: 1000 + 600 sin IVA
        // Market Share en «con IVA» suma igual que «Ventas Totales» con IVA
        expect(c.totalVentasFisica + c.totalVentasMoral).toBeCloseTo(2320, 2);
        expect(c.totalVentasMoral).toBeCloseTo(696, 2); // CIAT cuenta en Pachuca y es moral

        (el().querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(c.totalVentasFisica + c.totalVentasMoral).toBeCloseTo(2000, 2);
        expect(c.totalVentasGlobal).toBeCloseTo(2000, 2); // sin IVA: venta exacta vs meta sin IVA
        expect(c.totalMetaGlobal).toBeCloseTo(2000, 2);
        expect(c.porcentajeMetaGlobal).toBeCloseTo(100, 2); // el avance no depende del selector
        expect(c.segmentosSucursales[0].totalVendido).toBeCloseTo(1600, 2);
        flush(2000);
        discardPeriodicTasks();
    }));

    it('Progreso_Meta_Anual_de_una_sucursal_cambia_con_el_selector_y_el_avance_no', fakeAsync(() => {
        const una = {
            ...respuesta,
            kpis: { totalVentas: 2320, utilidadBruta: 2000, totalFacturas: 2, totalClientes: 1, ventaPromedio: 1160 },
            metaAnual: 4000,
            topVendedores: [{ vendedor: 'Ana Pérez', totalVendido: 2320 }],
            detalle: [
                { documentoId: 1, fecha: '2026-01-10T00:00:00', sucursal: 'Factura Pachuca (ALMACEN PACHUCA)', folio: '1', totalDocumento: 2320, netoDocumento: 2000, cliente: 'Alfa', vendedor: 'Ana Pérez', producto: 'Cable', cantidad: 1, precio: 2000, netoMovimiento: 2000, esMoral: false }
            ]
        };
        (TestBed.inject(ReportVentasService) as any).getDashboardVentas.and.returnValue(of(una));
        c.sucursal = 'PACHUCA';
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();

        // Con IVA: venta, meta y vendedor en esa base; el avance sale igual
        expect(c.ventasAnual).toBeCloseTo(2320, 2);
        expect(c.metaAnual).toBeCloseTo(4640, 2);
        expect(c.porcentajeMetaAnual).toBeCloseTo(50, 2);
        expect(c.segmentosAgentes[0].totalVendido).toBeCloseTo(2320, 2);
        expect(c.segmentosAgentes[0].ventasMensuales[0].total).toBeCloseTo(2320, 2);

        (el().querySelector('[data-testid="iva-sin"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        tick(100);
        fixture.detectChanges();

        expect(c.ventasAnual).toBeCloseTo(2000, 2);
        expect(c.metaAnual).toBeCloseTo(4000, 2);
        expect(c.porcentajeMetaAnual).toBeCloseTo(50, 2);
        expect(c.segmentosAgentes[0].totalVendido).toBeCloseTo(2000, 2);
        expect(c.segmentosAgentes[0].anchoPorcentaje).toBeCloseTo(50, 2);
        expect(c.segmentosAgentes[0].ventasMensuales[0].total).toBeCloseTo(2000, 2);
        flush(2000);
        discardPeriodicTasks();
    }));
});
