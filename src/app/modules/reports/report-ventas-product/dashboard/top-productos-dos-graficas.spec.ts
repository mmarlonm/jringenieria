import { ComponentFixture, TestBed, fakeAsync, flush, tick, discardPeriodicTasks } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import * as Highcharts from 'highcharts';
import { ReportVentasProductDashboardComponent } from './dashboard.component';
import { ReportVentasProductService } from '../report-ventas-product.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

/** Modificaciones del CEO (14-dic-2026), punto 7: «Top 10 Productos» mezclaba monto y unidades; ahora son dos gráficas. */
describe('Reporte de ventas por producto — Top productos por monto y por unidades', () => {
    let fixture: ComponentFixture<ReportVentasProductDashboardComponent>;
    let c: ReportVentasProductDashboardComponent;

    const p = (codigo: string, total: number, cantidad: number) => ({
        codigoProducto: codigo, nombreProducto: `Item ${codigo}`, totalVendido: total, cantidadVendida: cantidad,
        clasificacion: 'Motores', clasificacionPadre: 'WEG', sucursal: 'PACHUCA'
    });
    // Monto: A(5000) > B(3000) > C(1000) > D(900);  Unidades: D(500) > C(400) > B(30) > A(10)
    const datos = [p('A', 5000, 10), p('B', 3000, 30), p('C', 1000, 400), p('D', 900, 500), p('A', 1160, 0)];

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportVentasProductService', ['getDashboardVentasProduct']);
        servicio.getDashboardVentasProduct.and.returnValue(of(datos));
        await TestBed.configureTestingModule({
            imports: [ReportVentasProductDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasProductService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportVentasProductDashboardComponent);
        c = fixture.componentInstance;
    });

    const grafica = (id: string) => (Highcharts as any).charts.filter((x: any) => x && x.renderTo?.id === id).pop();
    const nombres = (g: any): string[] => g.series[0].data.map((d: any) => d.name);

    function cargar(): void {
        fixture.detectChanges();
        tick(400);
        fixture.detectChanges();
    }

    it('Hay_dos_graficas_independientes_ordenadas_de_mayor_a_menor', fakeAsync(() => {
        cargar();
        const monto = grafica('chartTopProductosMonto');
        const piezas = grafica('chartTopProductosPiezas');
        expect(monto).withContext('gráfica por monto').toBeTruthy();
        expect(piezas).withContext('gráfica por unidades').toBeTruthy();

        expect(nombres(monto)).toEqual(['Item A', 'Item B', 'Item C', 'Item D']);
        expect(monto.series[0].data[0].y).toBe(6160); // A suma sus dos partidas
        expect(nombres(piezas)).toEqual(['Item D', 'Item C', 'Item B', 'Item A']);
        expect(piezas.series[0].data[0].y).toBe(500);
        flush(2000);
        discardPeriodicTasks();
    }));

    it('Cada_gráfica_tiene_su_selector_de_cantidad_de_productos', fakeAsync(() => {
        cargar();
        c.topMontoN = 2;
        c.cambiarTopProductos();
        tick(10);
        expect(nombres(grafica('chartTopProductosMonto'))).toEqual(['Item A', 'Item B']);
        expect(nombres(grafica('chartTopProductosPiezas')).length).toBe(4);

        c.topPiezasN = 3;
        c.cambiarTopProductos();
        tick(10);
        expect(nombres(grafica('chartTopProductosPiezas'))).toEqual(['Item D', 'Item C', 'Item B']);
        expect(c.opcionesTopProductos).toEqual(jasmine.arrayContaining([5, 10, 15, 20]));
        flush(2000);
        discardPeriodicTasks();
    }));

    it('El_monto_sigue_el_selector_de_IVA_y_las_unidades_no_cambian', fakeAsync(() => {
        cargar();
        c.cambiarModoIva('sin');
        tick(100);
        expect(grafica('chartTopProductosMonto').series[0].data[0].y).toBeCloseTo(6160 / 1.16, 2);
        expect(grafica('chartTopProductosPiezas').series[0].data[0].y).toBe(500);
        flush(2000);
        discardPeriodicTasks();
    }));

    it('Respeta_el_filtro_de_codigos_del_dashboard', fakeAsync(() => {
        cargar();
        c.codigosProducto = 'C';
        c.filterCodes();
        tick(10);
        expect(nombres(grafica('chartTopProductosMonto'))).toEqual(['Item C']);
        expect(nombres(grafica('chartTopProductosPiezas'))).toEqual(['Item C']);
        flush(2000);
        discardPeriodicTasks();
    }));
});
