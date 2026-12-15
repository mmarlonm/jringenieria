import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ReportPortfolioOverdueDashboardComponent, CarteraVencidaDto } from './dashboard.component';
import { ReportPortfolioOverdueService } from '../report-portfolio-overdue.service';

/** Modificaciones del CEO (14-dic-2026), puntos 5 y 6 del reporte de cartera vencida. */
describe('Reporte de cartera vencida — tops por cliente y filtros por columna', () => {
    let fixture: ComponentFixture<ReportPortfolioOverdueDashboardComponent>;
    let c: ReportPortfolioOverdueDashboardComponent;
    const el = () => fixture.nativeElement as HTMLElement;

    const fila = (cliente: string, documento: string, saldoPendiente: number, estatus: string, extra: Partial<CarteraVencidaDto> = {}): CarteraVencidaDto => ({
        sucursal: 'SANTA JULIA', agente: 'ANA', cliente, rfc: 'XAXX010101000', documento, metodoPago: 'PUE', condicionesPago: '30',
        fechaEmision: '2026-10-01T00:00:00', fechaVencimiento: '2026-11-01T00:00:00', diasVencido: estatus === 'VENCIDO' ? 40 : 0,
        totalFactura: saldoPendiente, saldoPendiente, estatus, moneda: 'MXN', tipoEmpresa: 1, ...extra
    });

    const datos: CarteraVencidaDto[] = [
        fila('MANANTIALES PEÑAFIEL', 'F-1', 100, 'VENCIDO'),
        fila('MANANTIALES PEÑAFIEL', 'F-2', 250, 'VENCIDO'),
        fila('XEMORTIZ', 'F-3', 300, 'VENCIDO', { moneda: 'USD', tipoEmpresa: 2, agente: 'LUIS' }),
        fila('DESARROLLOS INVI', 'F-5', 500, 'POR VENCER'),
        fila('DESARROLLOS INVI', 'F-6', 100, 'POR VENCER')
    ];

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* */ }
        const servicio = jasmine.createSpyObj('ReportPortfolioOverdueService', ['getDashboardReport']);
        servicio.getDashboardReport.and.returnValue(of(datos));
        await TestBed.configureTestingModule({
            imports: [ReportPortfolioOverdueDashboardComponent, NoopAnimationsModule],
            providers: [{ provide: ReportPortfolioOverdueService, useValue: servicio }]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportPortfolioOverdueDashboardComponent);
        c = fixture.componentInstance;
        fixture.detectChanges();
    });

    const categorias = (o: any) => o.xAxis.categories as string[];
    const puntos = (o: any) => o.series[0].data as any[];

    it('Top_vencida_agrupa_por_cliente_con_la_suma_y_los_folios', () => {
        expect(categorias(c.chartOptions)).toEqual(['MANANTIALES PEÑAFIEL', 'XEMORTIZ']);
        expect(puntos(c.chartOptions)[0].y).toBe(350);
        expect(puntos(c.chartOptions)[0].folios).toBe('F-1, F-2');
    });

    it('Top_por_vencer_es_una_segunda_grafica_con_la_misma_agrupacion', () => {
        expect(categorias(c.chartPorVencerOptions)).toEqual(['DESARROLLOS INVI']);
        expect(puntos(c.chartPorVencerOptions)[0].y).toBe(600);
        expect(puntos(c.chartPorVencerOptions)[0].folios).toBe('F-5, F-6');
    });

    it('El_selector_de_cantidad_es_independiente_en_cada_grafica', () => {
        expect(c.topVencidoN).toBe(5);
        expect(c.topPorVencerN).toBe(5);
        c.topVencidoN = 1;
        c.cambiarTopClientes();
        expect(categorias(c.chartOptions)).toEqual(['MANANTIALES PEÑAFIEL']);
        expect(categorias(c.chartPorVencerOptions)).toEqual(['DESARROLLOS INVI']);
        expect(c.opcionesTopClientes).toContain(10);
        expect(c.opcionesTopClientes).toContain(20);
    });

    it('Sin_IVA_ambas_graficas_muestran_el_importe_sin_IVA', () => {
        c.cambiarModoIva('sin');
        expect(puntos(c.chartOptions)[0].y).toBeCloseTo(350 / 1.16, 2);
        expect(puntos(c.chartPorVencerOptions)[0].y).toBeCloseTo(600 / 1.16, 2);
    });

    it('Cada_columna_de_Detalle_de_Facturas_tiene_su_filtro', () => {
        const llaves = ['sucursal', 'empresa', 'agente', 'cliente', 'documento', 'fechaEmision', 'fechaVencimiento', 'dias', 'saldoTotal', 'pendiente', 'moneda', 'estatus'];
        for (const k of llaves) {
            expect(el().querySelector(`[data-testid="filtro-col-${k}"]`)).withContext(k).toBeTruthy();
        }
    });

    function escribir(llave: string, texto: string): void {
        const input = el().querySelector(`[data-testid="filtro-col-${llave}"]`) as HTMLInputElement;
        input.value = texto;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
    }
    const filas = () => el().querySelectorAll('tbody tr').length;

    it('Escribir_en_el_filtro_de_una_columna_reduce_las_filas', () => {
        expect(filas()).toBe(5);
        escribir('cliente', 'xemo');
        expect(filas()).toBe(1);
        escribir('cliente', '');
        escribir('moneda', 'usd');
        expect(filas()).toBe(1);
        escribir('moneda', '');
        escribir('estatus', 'por vencer');
        expect(filas()).toBe(2);
        escribir('documento', 'F-6');
        expect(filas()).toBe(1);
    });

    it('Los_filtros_de_varias_columnas_se_combinan_y_el_de_empresa_busca_por_el_nombre_mostrado', () => {
        escribir('empresa', 'jr ing');
        expect(filas()).toBe(1); // tipoEmpresa 2
        escribir('agente', 'ana');
        expect(filas()).toBe(0);
    });

    describe('modo oscuro', () => {
        afterEach(() => document.body.classList.remove('dark'));

        it('El_tooltip_de_las_graficas_tiene_fondo_oscuro', () => {
            document.body.classList.add('dark');
            c.buildCharts();
            const t = c.chartOptions.tooltip as any;
            expect(t.backgroundColor).toBe('#0F172A');
            expect((c.chartPorVencerOptions.tooltip as any).backgroundColor).toBe('#0F172A');
        });

        it('El_tooltip_es_blanco_en_modo_claro', () => {
            c.buildCharts();
            expect((c.chartOptions.tooltip as any).backgroundColor).toBe('#FFFFFF');
        });

        it('Las_filas_vencidas_y_por_vencer_traen_tinte_oscuro_para_no_dejar_letras_claras_sobre_fondo_palido', () => {
            const filasVencidas = Array.from(el().querySelectorAll('tbody tr.bg-red-50'));
            const porVencer = Array.from(el().querySelectorAll('tbody tr.bg-amber-50'));
            expect(filasVencidas.length).toBe(3);
            expect(porVencer.length).toBe(2);
            filasVencidas.forEach(f => expect(f.classList.contains('dark:bg-red-900/25')).toBeTrue());
            porVencer.forEach(f => expect(f.classList.contains('dark:bg-amber-900/25')).toBeTrue());
        });
    });
});
