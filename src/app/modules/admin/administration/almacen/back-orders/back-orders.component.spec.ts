import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { BackOrderFila, ResultadoBackOrders } from '../almacen.types';
import { BackOrdersComponent } from './back-orders.component';
import { BackOrdersExcelService } from './back-orders-excel.service';

function fila(n: number, parcial: Partial<BackOrderFila> = {}): BackOrderFila {
    return {
        folioOC: `OC-${1000 + n}`,
        proveedor: 'Proveedor Ficticio SA de CV',
        sucursal: 'Querétaro',
        razonSocial: 'Empresa Ficticia SA de CV',
        idSolicitud: 1000 + n,
        idOcPartida: n,
        fechaEmisionOc: '2026-12-01',
        codigoProducto: 'INT-0001',
        descripcion: 'Interruptor termomagnético 3P 63A',
        cantidadSolicitada: 10,
        cantidadRecibida: 6,
        cantidadPendiente: 4,
        precioUnitario: 250.5,
        importeTotalCompra: 2505,
        importePendiente: 1002,
        fechaCompromiso: '2026-12-28',
        fechaUltimaRecepcion: '2026-12-22',
        estatusEntrega: 'Parcial',
        observaciones: null,
        cantidadDevuelta: 0,
        sinFactura: false,
        cantidadFacturada: null,
        cantidadPendienteFacturar: null,
        folioFactura: null,
        ...parcial
    };
}

function resultado(n: number, parcial: Partial<BackOrderFila> = {}): ResultadoBackOrders {
    return { total: n, items: Array.from({ length: n }, (_, i) => fila(i + 1, parcial)) };
}

describe('BackOrdersComponent (G4)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let excel: jasmine.SpyObj<BackOrdersExcelService>;

    async function montar(
        inicial: ResultadoBackOrders | HttpErrorResponse = resultado(2),
        catalogoFalla = false
    ): Promise<{
        fixture: ComponentFixture<BackOrdersComponent>;
        cmp: BackOrdersComponent;
    }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['listarBackOrders', 'catalogoAlmacenes']);
        servicio.listarBackOrders.and.returnValue(
            inicial instanceof HttpErrorResponse ? throwError(() => inicial) : of(inicial)
        );
        servicio.catalogoAlmacenes.and.returnValue(catalogoFalla ? throwError(() => new HttpErrorResponse({ status: 500 })) : of([]));
        excel = jasmine.createSpyObj<BackOrdersExcelService>('BackOrdersExcelService', ['exportar']);
        excel.exportar.and.resolveTo();

        await TestBed.configureTestingModule({
            imports: [BackOrdersComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: AlmacenService, useValue: servicio },
                { provide: BackOrdersExcelService, useValue: excel }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(BackOrdersComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function el(fixture: ComponentFixture<BackOrdersComponent>): HTMLElement {
        return fixture.nativeElement as HTMLElement;
    }

    function ids(fixture: ComponentFixture<BackOrdersComponent>, id: string): HTMLElement[] {
        return Array.from(el(fixture).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
    }

    function texto(fixture: ComponentFixture<BackOrdersComponent>): string {
        return (el(fixture).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Al_abrir_consulta_sin_las_completas_y_muestra_el_total_y_las_filas', async () => {
        const { fixture } = await montar(resultado(2));

        expect(servicio.listarBackOrders).toHaveBeenCalledOnceWith({ incluirCompletas: false });
        expect(ids(fixture, 'total-bo')[0].textContent).toContain('2');
        expect(ids(fixture, 'fila-bo').length).toBe(2);
        const t = texto(fixture);
        expect(t).toContain('OC-1001');
        expect(t).toContain('INT-0001');
        expect(t).toContain('01/12/2026');
        expect(t).toContain('28/12/2026');
    });

    it('Si_falla_el_catalogo_las_sucursales_salen_solo_de_las_filas_y_la_lista_sigue', async () => {
        const { cmp } = await montar(resultado(2, { sucursal: 'Querétaro' }), true);

        expect(cmp.errorMensaje).toBeNull();
        expect(cmp.filas.length).toBe(2);
        expect(cmp.opcionesSucursal).toEqual(['Querétaro']);
    });

    it('Los_filtros_se_mandan_recortados_y_los_vacios_se_omiten', async () => {
        const { cmp } = await montar();
        cmp.filtroProveedor = '  Proveedor  ';
        cmp.filtroSucursal = 'Querétaro';
        cmp.filtroProducto = ' INT ';
        cmp.filtroDesde = '2026-12-01';
        cmp.filtroHasta = '2026-12-31';
        cmp.filtroEstatus = 'Parcial';
        cmp.incluirCompletas = true;

        cmp.aplicarFiltros();

        expect(servicio.listarBackOrders.calls.mostRecent().args[0]).toEqual({
            proveedor: 'Proveedor',
            sucursal: 'Querétaro',
            producto: 'INT',
            compromisoDesde: '2026-12-01',
            compromisoHasta: '2026-12-31',
            estatus: 'Parcial',
            incluirCompletas: true
        });
    });

    it('Filtrar_por_estatus_Completa_pide_tambien_las_completas_aunque_no_se_marque_la_casilla', async () => {
        const { cmp } = await montar();
        cmp.filtroEstatus = 'Completa';
        cmp.incluirCompletas = false;

        cmp.aplicarFiltros();

        expect(servicio.listarBackOrders.calls.mostRecent().args[0]).toEqual({
            estatus: 'Completa',
            incluirCompletas: true
        });
    });

    it('Con_la_fecha_inicial_posterior_a_la_final_no_consulta', async () => {
        const { fixture, cmp } = await montar();
        servicio.listarBackOrders.calls.reset();
        cmp.filtroDesde = '2026-12-31';
        cmp.filtroHasta = '2026-12-01';

        cmp.aplicarFiltros();
        fixture.detectChanges();

        expect(servicio.listarBackOrders).not.toHaveBeenCalled();
        expect(ids(fixture, 'error-bo')[0].textContent).toContain('fecha inicial no puede ser posterior');
    });

    it('Limpiar_vuelve_a_consultar_con_los_filtros_por_omision', async () => {
        const { cmp } = await montar();
        cmp.filtroProveedor = 'X';
        cmp.incluirCompletas = true;

        cmp.limpiarFiltros();

        expect(servicio.listarBackOrders.calls.mostRecent().args[0]).toEqual({ incluirCompletas: false });
        expect(cmp.filtroProveedor).toBe('');
        expect(cmp.incluirCompletas).toBeFalse();
    });

    it('Si_hay_mas_de_5000_filas_muestra_el_mensaje_del_API_y_ninguna_fila', async () => {
        const error = new HttpErrorResponse({
            status: 422,
            error: { mensaje: 'Hay más de 5,000 filas; filtra por proveedor, sucursal o fechas.' }
        });
        const { fixture } = await montar(error);

        expect(ids(fixture, 'error-bo')[0].textContent).toContain('Hay más de 5,000 filas');
        expect(ids(fixture, 'fila-bo').length).toBe(0);
        expect((ids(fixture, 'btn-exportar-bo')[0] as HTMLButtonElement).disabled).toBeTrue();
    });

    it('Sin_resultados_muestra_el_estado_vacio_y_no_deja_exportar', async () => {
        const { fixture } = await montar(resultado(0));

        expect(ids(fixture, 'sin-resultados-bo').length).toBe(1);
        expect((ids(fixture, 'btn-exportar-bo')[0] as HTMLButtonElement).disabled).toBeTrue();
    });

    it('Los_tres_campos_de_facturacion_se_muestran_como_guion', async () => {
        const { fixture } = await montar(resultado(1));

        const celdas = ids(fixture, 'celda-facturacion-bo');
        expect(celdas.length).toBe(3);
        celdas.forEach((c) => expect((c.textContent ?? '').trim()).toBe('—'));
    });

    it('Marca_las_partidas_sin_factura_y_muestra_lo_devuelto', async () => {
        const { fixture } = await montar({
            total: 2,
            items: [fila(1, { sinFactura: true, cantidadDevuelta: 2 }), fila(2, { sinFactura: false })]
        });

        expect(ids(fixture, 'chip-sin-factura-bo').length).toBe(1);
        expect(ids(fixture, 'celda-devuelta-bo')[0].textContent).toContain('2');
    });

    it('Con_mas_de_100_filas_muestra_100_y_Mostrar_mas_agrega_otras_100', async () => {
        const { fixture } = await montar(resultado(250));

        expect(ids(fixture, 'fila-bo').length).toBe(100);
        expect(ids(fixture, 'btn-mas-bo')[0].textContent).toContain('150');

        ids(fixture, 'btn-mas-bo')[0].click();
        fixture.detectChanges();
        expect(ids(fixture, 'fila-bo').length).toBe(200);

        ids(fixture, 'btn-mas-bo')[0].click();
        fixture.detectChanges();
        expect(ids(fixture, 'fila-bo').length).toBe(250);
        expect(ids(fixture, 'btn-mas-bo').length).toBe(0);
    });

    it('Exportar_manda_TODAS_las_filas_cargadas_y_no_solo_las_visibles', async () => {
        const { fixture } = await montar(resultado(250));

        ids(fixture, 'btn-exportar-bo')[0].click();

        expect(excel.exportar).toHaveBeenCalledTimes(1);
        expect(excel.exportar.calls.mostRecent().args[0].length).toBe(250);
        fixture.detectChanges();
    });

    it('Un_segundo_clic_mientras_exporta_no_genera_otro_archivo', async () => {
        const { fixture, cmp } = await montar();
        let terminar: () => void = () => undefined;
        excel.exportar.and.returnValue(new Promise<void>((resolver) => (terminar = resolver)));

        ids(fixture, 'btn-exportar-bo')[0].click();
        ids(fixture, 'btn-exportar-bo')[0].click();
        expect(excel.exportar).toHaveBeenCalledTimes(1);
        expect(cmp.exportando).toBeTrue();

        terminar();
        await fixture.whenStable();
        expect(cmp.exportando).toBeFalse();
    });

    it('Si_falla_la_generacion_del_Excel_lo_avisa_y_se_puede_reintentar', async () => {
        const { fixture, cmp } = await montar();
        excel.exportar.and.rejectWith(new Error('sin memoria'));

        ids(fixture, 'btn-exportar-bo')[0].click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(ids(fixture, 'error-bo')[0].textContent).toContain('No se pudo generar el archivo de Excel');
        expect(cmp.exportando).toBeFalse();
    });

    it('Abrir_una_fila_lleva_al_detalle_de_la_orden', async () => {
        const { fixture } = await montar();
        const navegar = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

        ids(fixture, 'btn-abrir-orden-bo')[0].click();

        expect(navegar).toHaveBeenCalledOnceWith(['/administration/almacen/orden', 1001]);
    });

    it('Los_botones_de_accion_llevan_la_clase_de_48_px', async () => {
        const { fixture } = await montar();

        for (const id of ['btn-buscar-bo', 'btn-limpiar-bo', 'btn-exportar-bo']) {
            expect(ids(fixture, id)[0].className).withContext(id).toContain('min-h-[48px]');
        }
    });
});
