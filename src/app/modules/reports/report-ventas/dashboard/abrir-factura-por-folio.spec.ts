import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ReportVentasDashboardComponent } from './dashboard.component';
import { ReportVentasService } from '../report-ventas.service';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { ChatIaService } from 'app/core/services/chat-ia.service';

/**
 * El folio de la factura de un pedido abre su detalle en el Reporte de ventas (/reports/report-venta?folio=…&fecha=…).
 * Los folios y datos son inventados.
 */
describe('Reporte de Ventas — abrir una factura desde el pedido', () => {
    let servicio: jasmine.SpyObj<ReportVentasService>;

    const respuesta = (folios: string[]) => ({
        kpis: { totalVentas: 0, utilidadBruta: 0, totalFacturas: folios.length, totalClientes: 1, ventaPromedio: 0 },
        ventasPorMes: [], topProductos: [], topClientes: [], topVendedores: [], ventasPorClasificacion: [],
        desglosePorSucursal: [],
        detalle: folios.map((folio, i) => ({
            documentoId: i + 1, fecha: '2026-12-15T00:00:00', sucursal: 'Queretaro', folio, totalDocumento: 1160,
            netoDocumento: 1000, cliente: 'Alfa', vendedor: 'Ana', producto: 'Cable', cantidad: 1, precio: 1000, netoMovimiento: 1000
        })),
        metaAnual: 0, metaMes: 0
    });

    function montar(queryParams: Record<string, string>, roles: string[] = ['admin']): { c: ReportVentasDashboardComponent; fixture: ComponentFixture<ReportVentasDashboardComponent> } {
        try { localStorage.clear(); } catch { /* */ }
        localStorage.setItem('userInformation', JSON.stringify({ roles, usuario: { unidadNegocio: { nombre: 'Puebla' } } }));
        servicio = jasmine.createSpyObj('ReportVentasService', ['getDashboardVentas', 'generarReporteIA']);
        TestBed.configureTestingModule({
            imports: [ReportVentasDashboardComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: ReportVentasService, useValue: servicio },
                { provide: CommonExcelExportService, useValue: jasmine.createSpyObj('Excel', ['exportTableToExcel']) },
                { provide: ChatIaService, useValue: jasmine.createSpyObj('Chat', ['setContext', 'clearContext']) },
                { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } } }
            ]
        });
        const fixture = TestBed.createComponent(ReportVentasDashboardComponent);
        return { c: fixture.componentInstance, fixture };
    }

    function espiar(c: ReportVentasDashboardComponent) {
        const dialog = spyOn((c as any).dialog as MatDialog, 'open').and.returnValue({} as any);
        const snack = spyOn((c as any).snackBar as MatSnackBar, 'open');
        return { dialog, snack };
    }

    it('Con_folio_y_fecha_busca_en_todas_las_sucursales_y_ambas_empresas_en_ese_dia_y_abre_el_detalle', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ 940', fecha: '2026-12-15' });
        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000939', 'FJRQ0000000940'])));
        const { dialog, snack } = espiar(c);

        fixture.detectChanges(); // ngOnInit
        tick(400);
        flush();

        const [sucursal, inicio, fin, esMoral] = servicio.getDashboardVentas.calls.mostRecent().args;
        expect(sucursal).toBe('TODAS');
        expect(esMoral).toBe('3');
        expect(inicio).toEqual(new Date(2026, 11, 13, 0, 0, 0, 0));
        expect(fin).toEqual(new Date(2026, 11, 17, 23, 59, 59, 999));
        expect(dialog).toHaveBeenCalledTimes(1);
        expect(dialog.calls.mostRecent().args[1]!.data).toEqual(jasmine.objectContaining({ folio: 'FJRQ0000000940' }));
        expect(snack).not.toHaveBeenCalled();
    }));

    it('Si_el_folio_no_esta_en_el_rango_avisa_con_claridad_y_no_abre_nada', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ940', fecha: '2026-12-15' });
        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000001'])));
        const { dialog, snack } = espiar(c);

        fixture.detectChanges();
        tick(400);
        flush();

        expect(dialog).not.toHaveBeenCalled();
        expect(snack).toHaveBeenCalledTimes(1);
        const mensaje = snack.calls.mostRecent().args[0] as string;
        expect(mensaje).toContain('FJRQ940');
        expect(mensaje).toContain('13/12/2026');
        expect(mensaje).toContain('17/12/2026');
    }));

    it('Si_el_reporte_no_trae_ventas_en_ese_rango_tambien_avisa', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ940', fecha: '2026-12-15' });
        servicio.getDashboardVentas.and.returnValue(of(respuesta([])));
        const { dialog, snack } = espiar(c);

        fixture.detectChanges();
        tick(400);
        flush();

        expect(dialog).not.toHaveBeenCalled();
        expect(snack).toHaveBeenCalledTimes(1);
    }));

    it('Si_el_API_falla_no_se_queda_el_folio_pendiente_para_la_siguiente_consulta', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ940', fecha: '2026-12-15' });
        servicio.getDashboardVentas.and.returnValue(throwError(() => new Error('boom')));
        const { dialog } = espiar(c);
        spyOn(console, 'error');

        fixture.detectChanges();
        tick(400);
        flush();

        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000940'])));
        c.consultar(); // el usuario vuelve a consultar a mano
        tick(400);
        flush();

        expect(dialog).not.toHaveBeenCalled();
    }));

    it('Sin_folio_en_la_URL_el_reporte_se_comporta_como_siempre', fakeAsync(() => {
        const { c, fixture } = montar({});
        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000940'])));
        const { dialog, snack } = espiar(c);

        fixture.detectChanges();
        tick(400);
        flush();

        const [sucursal, , , esMoral] = servicio.getDashboardVentas.calls.mostRecent().args;
        expect(sucursal).toBe('PACHUCA');
        expect(esMoral).toBe('1');
        expect(dialog).not.toHaveBeenCalled();
        expect(snack).not.toHaveBeenCalled();
    }));

    it('Con_folio_pero_sin_fecha_busca_en_el_rango_habitual_del_reporte', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ940' });
        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000940'])));
        const { dialog } = espiar(c);

        fixture.detectChanges();
        tick(400);
        flush();

        const [sucursal, inicio] = servicio.getDashboardVentas.calls.mostRecent().args;
        expect(sucursal).toBe('TODAS');
        expect((inicio as Date).getMonth()).toBe(0); // 1 de enero del año en curso, como el reporte
        expect(dialog).toHaveBeenCalledTimes(1);
    }));

    it('Quien_solo_ve_su_sucursal_la_conserva_y_no_se_le_abre_otra', fakeAsync(() => {
        const { c, fixture } = montar({ folio: 'FJRQ940', fecha: '2026-12-15' }, ['ventas']);
        servicio.getDashboardVentas.and.returnValue(of(respuesta(['FJRQ0000000940'])));
        espiar(c);

        fixture.detectChanges();
        tick(400);
        flush();

        expect(servicio.getDashboardVentas.calls.mostRecent().args[0]).toBe('Puebla');
    }));
});
