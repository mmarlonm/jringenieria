import { ReportVentasDashboardComponent } from './dashboard.component';
import { ReportExpensesDashboardComponent } from '../../report-expenses/dashboard/dashboard.component';
import { ReportVentasAgenteDashboardComponent } from '../../report-ventas-agente/dashboard/dashboard.component';
import { factorIvaDeKpis, seriesVentasEnModo } from 'app/shared/utils/iva';

/** Lógica de IVA del Reporte de Ventas (sp_CRM_DashboardVentas) y de Gastos, sin montar las pantallas. */
describe('Reportes con y sin IVA', () => {
    describe('Reporte de Ventas', () => {
        let c: ReportVentasDashboardComponent;
        const resp = {
            kpis: { totalVentas: 1160, utilidadBruta: 1000, totalFacturas: 4, ventaPromedio: 290 },
            ventasPorMes: [{ mes: 1, totalMes: 116, metaMes: 50 }],
            topProductos: [{ producto: 'Cable', totalVendido: 100 }],
            topClientes: [{ cliente: 'Alfa', totalComprado: 232 }],
            topVendedores: [{ vendedor: 'Ana', totalVendido: 348 }],
            ventasPorClasificacion: [{ marca: 'WEG', linea: 'Motores', totalVendido: 580 }],
            detalle: []
        };

        beforeEach(() => {
            c = new ReportVentasDashboardComponent(null!, null!, null!, null!, null!, null!, null!);
            (c as any).lastResponse = resp;
            c.kpis.totalVentas = 1160;
            c.kpis.utilidadBruta = 1000;
            c.kpis.totalFacturas = 4;
            c.kpis.ventaPromedio = 290;
        });

        it('El_factor_es_el_IVA_real_del_periodo_y_sin_datos_es_16', () => {
            expect(c.factorIva).toBeCloseTo(1.16, 10);
            (c as any).lastResponse = { kpis: { totalVentas: 1080, utilidadBruta: 1000 } };
            expect(c.factorIva).toBeCloseTo(1.08, 10);
            (c as any).lastResponse = { kpis: { totalVentas: 0, utilidadBruta: 0 } };
            expect(c.factorIva).toBeCloseTo(1.16, 10);
            (c as any).lastResponse = null;
            expect(c.factorIva).toBeCloseTo(1.16, 10);
        });

        it('Las_tarjetas_usan_los_dos_importes_reales', () => {
            expect(c.ventasPar).toEqual({ sin: 1000, con: 1160 });
            expect(c.promedioPar).toEqual({ sin: 250, con: 290 });
            expect(c.ivaDelPeriodo).toBe(160);
        });

        it('Con_IVA_solo_convierte_los_productos_que_vienen_sin_IVA', () => {
            c.modoIva = 'con';
            const d = c.paraGraficas(resp);
            expect(d.topProductos[0].totalVendido).toBeCloseTo(116, 6);
            expect(d.ventasPorMes[0].totalMes).toBe(116);
            expect(d.topClientes[0].totalComprado).toBe(232);
            expect(d.topVendedores[0].totalVendido).toBe(348);
            expect(d.ventasPorClasificacion[0].totalVendido).toBe(580);
            expect(resp.topProductos[0].totalVendido).toBe(100); // no modifica la respuesta original
        });

        it('Sin_IVA_convierte_lo_que_viene_con_IVA_y_deja_las_metas', () => {
            c.modoIva = 'sin';
            const d = c.paraGraficas(resp);
            expect(d.ventasPorMes[0].totalMes).toBeCloseTo(100, 6);
            expect(d.ventasPorMes[0].metaMes).toBe(50);
            expect(d.topClientes[0].totalComprado).toBeCloseTo(200, 6);
            expect(d.topVendedores[0].totalVendido).toBeCloseTo(300, 6);
            expect(d.ventasPorClasificacion[0].totalVendido).toBeCloseTo(500, 6);
            expect(d.topProductos[0].totalVendido).toBe(100);
        });
    });

    describe('Reporte de Gastos', () => {
        it('Usa_el_subtotal_o_subtotal_mas_IVA_de_cada_gasto', () => {
            const g = Object.create(ReportExpensesDashboardComponent.prototype) as ReportExpensesDashboardComponent;
            const gasto: any = { cantidad: 1000, impuestos: 160 };
            g.modoIva = 'sin';
            expect(g.importe(gasto)).toBe(1000);
            g.modoIva = 'con';
            expect(g.importe(gasto)).toBe(1160);
            expect(g.parIva({ cantidad: 50, impuestos: null } as any)).toEqual({ sin: 50, con: 50 });
        });
    });

    describe('Ventas por agente (mismo procedimiento base)', () => {
        it('Tarjetas_y_graficas_igual_que_Ventas', () => {
            const a = Object.create(ReportVentasAgenteDashboardComponent.prototype) as any;
            a.kpis = { totalVentas: 2320, utilidadBruta: 2000, totalFacturas: 8, ventaPromedio: 290 };
            a.lastResponse = { kpis: a.kpis };
            a.modoIva = 'sin';
            expect(a.factorIva).toBeCloseTo(1.16, 10);
            expect(a.ventasPar).toEqual({ sin: 2000, con: 2320 });
            expect(a.promedioPar).toEqual({ sin: 250, con: 290 });
            expect(a.ivaDelPeriodo).toBe(320);
            expect(a.paraGraficas({ ventasPorMes: [{ totalMes: 232 }] }).ventasPorMes[0].totalMes).toBeCloseTo(200, 6);
        });
    });

    describe('funciones compartidas', () => {
        it('Factor_del_periodo_con_respaldo_de_16', () => {
            expect(factorIvaDeKpis({ totalVentas: 116, utilidadBruta: 100 })).toBeCloseTo(1.16, 10);
            expect(factorIvaDeKpis({ totalVentas: -116, utilidadBruta: -100 })).toBeCloseTo(1.16, 10); // solo devoluciones
            expect(factorIvaDeKpis({ totalVentas: 100, utilidadBruta: -5 })).toBeCloseTo(1.16, 10);   // dato raro: 16%
            expect(factorIvaDeKpis(null)).toBeCloseTo(1.16, 10);
        });

        it('Sin_respuesta_no_truena', () => {
            expect(seriesVentasEnModo(null, 'sin', 1.16)).toBeNull();
            expect(seriesVentasEnModo({}, 'sin', 1.16).ventasPorMes).toEqual([]);
        });
    });
});
