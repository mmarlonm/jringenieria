import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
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
        catalogoFalla = false,
        query: Record<string, string> = {}
    ): Promise<{
        fixture: ComponentFixture<BackOrdersComponent>;
        cmp: BackOrdersComponent;
    }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['listarBackOrders', 'sucursalesAlmacen']);
        servicio.listarBackOrders.and.returnValue(
            inicial instanceof HttpErrorResponse ? throwError(() => inicial) : of(inicial)
        );
        servicio.sucursalesAlmacen.and.returnValue(catalogoFalla ? throwError(() => new HttpErrorResponse({ status: 500 })) : of([]));
        excel = jasmine.createSpyObj<BackOrdersExcelService>('BackOrdersExcelService', ['exportar']);
        excel.exportar.and.resolveTo();

        await TestBed.configureTestingModule({
            imports: [BackOrdersComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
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

    it('Sin_datos_de_facturacion_las_tres_celdas_muestran_guion', async () => {
        const { fixture } = await montar(resultado(1));

        const celdas = ids(fixture, 'celda-facturacion-bo');
        expect(celdas.length).toBe(3);
        celdas.forEach((c) => expect((c.textContent ?? '').trim()).toBe('—'));
    });

    it('Con_datos_de_facturacion_muestra_facturada_pendiente_y_folio', async () => {
        const { fixture } = await montar(
            resultado(1, { cantidadFacturada: 4, cantidadPendienteFacturar: 6.5, folioFactura: 'A-1042, B-77' })
        );

        const celdas = ids(fixture, 'celda-facturacion-bo').map((c) => (c.textContent ?? '').trim());
        expect(celdas).toEqual(['4', '6.5', 'A-1042, B-77']);
    });

    it('Una_partida_con_cero_facturado_muestra_0_y_no_guion', async () => {
        const { fixture } = await montar(resultado(1, { cantidadFacturada: 0, cantidadPendienteFacturar: 10, folioFactura: null }));

        const celdas = ids(fixture, 'celda-facturacion-bo').map((c) => (c.textContent ?? '').trim());
        expect(celdas).toEqual(['0', '10', '—']);
    });

    it('La_tarjeta_del_celular_muestra_la_facturacion', async () => {
        const { fixture } = await montar(
            resultado(1, { cantidadFacturada: 4, cantidadPendienteFacturar: 6, folioFactura: 'A-1042' })
        );

        const t = (ids(fixture, 'facturacion-movil-bo')[0].textContent ?? '').replace(/\s+/g, ' ');
        expect(t).toContain('4');
        expect(t).toContain('6');
        expect(t).toContain('A-1042');
        expect(ids(fixture, 'facturacion-movil-bo')[0].textContent).not.toBe('—');
    });

    it('Sin_datos_de_facturacion_la_tarjeta_del_celular_muestra_guion', async () => {
        const { fixture } = await montar(resultado(1));

        expect((ids(fixture, 'facturacion-movil-bo')[0].textContent ?? '').trim()).toBe('—');
    });

    it('El_filtro_de_facturacion_se_manda_al_servicio_y_Limpiar_lo_quita', async () => {
        const { cmp } = await montar(resultado(1));
        servicio.listarBackOrders.calls.reset();

        cmp.filtroFacturacion = 'FacturadoSinRecibir';
        cmp.aplicarFiltros();
        expect(servicio.listarBackOrders).toHaveBeenCalledOnceWith({ incluirCompletas: false, facturacion: 'FacturadoSinRecibir' });

        servicio.listarBackOrders.calls.reset();
        cmp.limpiarFiltros();
        expect(cmp.filtroFacturacion).toBe('');
        expect(servicio.listarBackOrders).toHaveBeenCalledOnceWith({ incluirCompletas: false });
    });

    it('El_selector_de_facturacion_ofrece_las_dos_alertas', async () => {
        const { fixture, cmp } = await montar(resultado(1));

        expect(ids(fixture, 'filtro-facturacion-bo').length).toBe(1);
        expect(cmp.opcionesFacturacion.map((o) => o.valor)).toEqual(['RecibidoSinFacturar', 'FacturadoSinRecibir']);
        expect(cmp.opcionesFacturacion.map((o) => o.etiqueta)).toEqual(['Recibido sin facturar', 'Facturado sin recibir']);
    });

    it('Con_el_filtro_de_facturacion_la_casilla_de_completas_se_deshabilita_y_se_explica', async () => {
        const { fixture, cmp } = await montar(resultado(1));
        const casilla = () => ids(fixture, 'filtro-completas-bo')[0].querySelector('input') as HTMLInputElement;

        expect(casilla().disabled).toBeFalse();
        expect(ids(fixture, 'hint-facturacion-bo').length).toBe(0);

        cmp.filtroFacturacion = 'RecibidoSinFacturar';
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(casilla().disabled).toBeTrue();
        expect((ids(fixture, 'hint-facturacion-bo')[0].textContent ?? '')).toContain('incluidas las completas');
    });

    it('Si_llega_desde_una_tarjeta_de_alertas_consulta_con_su_filtro_y_su_sucursal', async () => {
        const { cmp } = await montar(resultado(1), false, { facturacion: 'RecibidoSinFacturar', sucursal: 'Querétaro' });

        expect(cmp.filtroFacturacion).toBe('RecibidoSinFacturar');
        expect(cmp.filtroSucursal).toBe('Querétaro');
        expect(servicio.listarBackOrders).toHaveBeenCalledOnceWith({
            sucursal: 'Querétaro',
            incluirCompletas: false,
            facturacion: 'RecibidoSinFacturar'
        });
    });

    it('Con_cantidades_de_facturacion_de_6_decimales_no_las_redondea_a_4', async () => {
        const { fixture } = await montar(
            resultado(1, { cantidadFacturada: 0.000025, cantidadPendienteFacturar: 0.999975, folioFactura: 'A-1' })
        );

        const celdas = ids(fixture, 'celda-facturacion-bo').map((c) => (c.textContent ?? '').trim());
        expect(celdas).toEqual(['0.000025', '0.999975', 'A-1']);
        const movil = (ids(fixture, 'facturacion-movil-bo')[0].textContent ?? '').replace(/\s+/g, ' ');
        expect(movil).toContain('0.000025');
        expect(movil).toContain('0.999975');
    });

    it('En_el_celular_los_ceros_de_facturacion_se_muestran_como_0_y_no_como_guion', async () => {
        const { fixture } = await montar(resultado(1, { cantidadFacturada: 0, cantidadPendienteFacturar: 0, folioFactura: null }));

        const movil = (ids(fixture, 'facturacion-movil-bo')[0].textContent ?? '').replace(/\s+/g, ' ').trim();
        expect(movil).toBe('Facturada 0 · Pend. 0');
    });

    it('Una_sucursal_que_llega_por_la_URL_aparece_en_el_selector_aunque_el_catalogo_falle_y_no_haya_filas', async () => {
        const { cmp } = await montar(resultado(0), true, { sucursal: 'León' });

        expect(cmp.filtroSucursal).toBe('León');
        expect(cmp.opcionesSucursal).toContain('León');
    });

    it('Un_filtro_de_facturacion_desconocido_en_la_URL_se_ignora', async () => {
        const { cmp } = await montar(resultado(1), false, { facturacion: 'Cualquier<script>' });

        expect(cmp.filtroFacturacion).toBe('');
        expect(servicio.listarBackOrders).toHaveBeenCalledOnceWith({ incluirCompletas: false });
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
