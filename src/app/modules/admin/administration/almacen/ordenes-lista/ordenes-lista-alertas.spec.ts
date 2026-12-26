import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { AlertasAlmacen, AlmacenPermisos } from '../almacen.types';
import { OrdenesListaComponent } from './ordenes-lista.component';

const ALERTAS: AlertasAlmacen = {
    vencidas: 4,
    sinFechaCompromiso: 7,
    excesosPorAutorizar: 2,
    sinFactura: 5,
    pendientesReflejar: 9,
    devolucionesAbiertas: 3,
    recibidoSinFacturar: 0,
    facturadoSinRecibir: 0,
    facturasPorRevisar: 0
};

const PERMISOS: AlmacenPermisos = {
    registrar: true,
    autorizar: true,
    compromisos: true,
    devoluciones: true,
    reflejo: true,
    alertas: true,
    catalogo: false,
    facturasRegistrar: false,
    facturasRevisar: false,
    importar: false
};

describe('OrdenesListaComponent · alertas y pestañas (G6)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(alertas: AlertasAlmacen | HttpErrorResponse = ALERTAS): Promise<ComponentFixture<OrdenesListaComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'listarOrdenes',
            'sucursalesAlmacen',
            'obtenerAlertas',
            'misPermisos',
            'listarDevoluciones',
            'listarPendientesReflejar',
            'listarFacturas'
        ]);
        servicio.listarOrdenes.and.returnValue(of({ total: 0, pagina: 1, tam: 25, items: [] }));
        servicio.sucursalesAlmacen.and.returnValue(of([]));
        servicio.obtenerAlertas.and.returnValue(alertas instanceof HttpErrorResponse ? throwError(() => alertas) : of(alertas));
        servicio.misPermisos.and.returnValue(of(PERMISOS));
        servicio.listarDevoluciones.and.returnValue(of({ total: 0, pagina: 1, tam: 25, items: [] }));
        servicio.listarPendientesReflejar.and.returnValue(of([]));
        servicio.listarFacturas.and.returnValue(of({ total: 0, pagina: 1, tam: 25, items: [] }));

        await TestBed.configureTestingModule({
            imports: [OrdenesListaComponent, NoopAnimationsModule],
            providers: [provideRouter([]), { provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(OrdenesListaComponent);
        fixture.detectChanges();
        return fixture;
    }

    function ids(fixture: ComponentFixture<OrdenesListaComponent>, id: string): HTMLElement[] {
        return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
    }

    function hay(fixture: ComponentFixture<OrdenesListaComponent>, selector: string): boolean {
        return (fixture.nativeElement as HTMLElement).querySelector(selector) !== null;
    }

    it('Al_abrir_pide_las_alertas_y_muestra_los_seis_conteos', async () => {
        const fixture = await montar();

        expect(servicio.obtenerAlertas).toHaveBeenCalledOnceWith(undefined);
        const valores = ['vencidas', 'sinFechaCompromiso', 'excesosPorAutorizar', 'sinFactura', 'pendientesReflejar', 'devolucionesAbiertas'].map(
            (clave) => ids(fixture, `alerta-${clave}`)[0].textContent!.replace(/\s+/g, ' ').trim()
        );
        expect(valores[0]).toContain('4');
        expect(valores[1]).toContain('7');
        expect(valores[2]).toContain('2');
        expect(valores[3]).toContain('5');
        expect(valores[4]).toContain('9');
        expect(valores[5]).toContain('3');
        expect(valores[0]).toContain('Vencidas');
        expect(valores[1]).toContain('Sin fecha compromiso');
        expect(valores[4]).toContain('Pendientes de reflejar');
    });

    it('Si_fallan_las_alertas_la_lista_sigue_y_no_hay_tarjetas', async () => {
        const fixture = await montar(new HttpErrorResponse({ status: 500 }));

        expect(ids(fixture, 'alerta-vencidas').length).toBe(0);
        expect(servicio.listarOrdenes).toHaveBeenCalledTimes(1);
        expect(hay(fixture, '[data-testid="panel-recepciones"]')).toBeTrue();
    });

    it('Las_alertas_se_vuelven_a_pedir_con_la_sucursal_elegida', async () => {
        const fixture = await montar();
        servicio.obtenerAlertas.calls.reset();

        fixture.componentInstance.filtroSucursal = ' Querétaro ';
        fixture.componentInstance.aplicarFiltros();

        expect(servicio.obtenerAlertas).toHaveBeenCalledOnceWith('Querétaro');
    });

    it('La_tarjeta_Vencidas_filtra_las_recepciones_por_estatus_Vencida', async () => {
        const fixture = await montar();
        servicio.listarOrdenes.calls.reset();

        ids(fixture, 'alerta-vencidas')[0].click();

        const filtro = servicio.listarOrdenes.calls.mostRecent().args[0];
        expect(filtro?.estatus).toBe('Vencida');
        expect(filtro?.sinCompromiso).toBeUndefined();
        expect(filtro?.sinFactura).toBeUndefined();
    });

    it('La_tarjeta_Sin_fecha_compromiso_y_la_de_Sin_factura_activan_su_filtro_y_apagan_los_otros', async () => {
        const fixture = await montar();

        ids(fixture, 'alerta-sinFechaCompromiso')[0].click();
        let filtro = servicio.listarOrdenes.calls.mostRecent().args[0];
        expect(filtro?.sinCompromiso).toBeTrue();
        expect(filtro?.sinFactura).toBeUndefined();
        expect(filtro?.estatus).toBeUndefined();

        ids(fixture, 'alerta-sinFactura')[0].click();
        filtro = servicio.listarOrdenes.calls.mostRecent().args[0];
        expect(filtro?.sinFactura).toBeTrue();
        expect(filtro?.sinCompromiso).toBeUndefined();
    });

    it('Al_abrir_una_alerta_de_recepciones_limpia_texto_y_proveedor_y_conserva_sucursal', async () => {
        const fixture = await montar();
        const cmp = fixture.componentInstance;
        cmp.filtroTexto = 'OC-99';
        cmp.filtroProveedor = 'Acme';
        cmp.filtroSucursal = 'Querétaro';
        servicio.listarOrdenes.calls.reset();
        servicio.obtenerAlertas.calls.reset();

        ids(fixture, 'alerta-vencidas')[0].click();

        expect(cmp.filtroTexto).toBe('');
        expect(cmp.filtroProveedor).toBe('');
        expect(cmp.filtroSucursal).toBe('Querétaro');
        const filtro = servicio.listarOrdenes.calls.mostRecent().args[0];
        expect(filtro?.estatus).toBe('Vencida');
        expect(filtro?.sucursal).toBe('Querétaro');
        expect(servicio.obtenerAlertas).toHaveBeenCalledOnceWith('Querétaro');
    });

    it('Abrir_una_alerta_de_recepciones_desde_otra_pestana_regresa_a_recepciones', async () => {
        const fixture = await montar();
        ids(fixture, 'tab-devoluciones')[0].click();
        fixture.detectChanges();
        expect(hay(fixture, 'app-almacen-devoluciones-lista')).toBeTrue();

        ids(fixture, 'alerta-vencidas')[0].click();
        fixture.detectChanges();

        expect(hay(fixture, '[data-testid="panel-recepciones"]')).toBeTrue();
        expect(hay(fixture, 'app-almacen-devoluciones-lista')).toBeFalse();
        expect(ids(fixture, 'tab-recepciones')[0].getAttribute('aria-selected')).toBe('true');
    });

    it('Limpiar_los_filtros_vuelve_a_pedir_las_alertas_sin_sucursal', async () => {
        const fixture = await montar();
        fixture.componentInstance.filtroSucursal = 'Querétaro';
        servicio.obtenerAlertas.calls.reset();

        fixture.componentInstance.limpiarFiltros();

        expect(servicio.obtenerAlertas).toHaveBeenCalledOnceWith(undefined);
    });

    it('Los_excesos_por_autorizar_son_solo_informativos', async () => {
        const fixture = await montar();

        expect(ids(fixture, 'alerta-excesosPorAutorizar')[0].tagName).not.toBe('BUTTON');
    });

    it('La_tarjeta_de_devoluciones_abiertas_abre_la_pestana_de_devoluciones', async () => {
        const fixture = await montar();

        ids(fixture, 'alerta-devolucionesAbiertas')[0].click();
        fixture.detectChanges();

        expect(hay(fixture, 'app-almacen-devoluciones-lista')).toBeTrue();
        expect(hay(fixture, '[data-testid="panel-recepciones"]')).toBeFalse();
        expect(ids(fixture, 'tab-devoluciones')[0].getAttribute('aria-selected')).toBe('true');
    });

    it('La_tarjeta_de_pendientes_de_reflejar_abre_su_pestana', async () => {
        const fixture = await montar();

        ids(fixture, 'alerta-pendientesReflejar')[0].click();
        fixture.detectChanges();

        expect(hay(fixture, 'app-almacen-pendientes-reflejar')).toBeTrue();
        expect(servicio.listarPendientesReflejar).toHaveBeenCalledTimes(1);
    });

    it('Las_pestanas_cambian_el_contenido_y_marcan_la_activa', async () => {
        const fixture = await montar();

        expect(ids(fixture, 'tab-recepciones')[0].getAttribute('aria-selected')).toBe('true');
        expect(hay(fixture, 'app-almacen-devoluciones-lista')).toBeFalse();
        expect(hay(fixture, 'app-almacen-pendientes-reflejar')).toBeFalse();

        ids(fixture, 'tab-pendientes')[0].click();
        fixture.detectChanges();
        expect(ids(fixture, 'tab-pendientes')[0].getAttribute('aria-selected')).toBe('true');
        expect(ids(fixture, 'tab-recepciones')[0].getAttribute('aria-selected')).toBe('false');
        expect(hay(fixture, 'app-almacen-pendientes-reflejar')).toBeTrue();

        ids(fixture, 'tab-recepciones')[0].click();
        fixture.detectChanges();
        expect(hay(fixture, '[data-testid="panel-recepciones"]')).toBeTrue();
        expect(hay(fixture, 'app-almacen-pendientes-reflejar')).toBeFalse();
    });

    it('Al_cambiar_de_pestana_se_refrescan_las_alertas', async () => {
        const fixture = await montar();
        servicio.obtenerAlertas.calls.reset();

        ids(fixture, 'tab-devoluciones')[0].click();

        expect(servicio.obtenerAlertas).toHaveBeenCalledTimes(1);
    });

    it('Las_pestanas_y_las_tarjetas_clicables_llevan_la_clase_de_48_px', async () => {
        const fixture = await montar();

        for (const id of ['tab-recepciones', 'tab-devoluciones', 'tab-pendientes', 'tab-facturas', 'alerta-vencidas', 'alerta-pendientesReflejar']) {
            expect(ids(fixture, id)[0].className).withContext(id).toContain('min-h-[48px]');
        }
    });

    const ALERTAS_CON_FACTURACION: AlertasAlmacen = { ...ALERTAS, recibidoSinFacturar: 8, facturadoSinRecibir: 2, facturasPorRevisar: 6 };

    it('Muestra_tambien_los_tres_conteos_de_facturacion_con_su_etiqueta', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);

        const texto = (clave: string) => ids(fixture, `alerta-${clave}`)[0].textContent!.replace(/\s+/g, ' ').trim();
        expect(texto('recibidoSinFacturar')).toContain('8');
        expect(texto('recibidoSinFacturar')).toContain('Recibido sin facturar');
        expect(texto('facturadoSinRecibir')).toContain('2');
        expect(texto('facturadoSinRecibir')).toContain('Facturado sin recibir');
        expect(texto('facturasPorRevisar')).toContain('6');
        expect(texto('facturasPorRevisar')).toContain('Facturas por revisar');
    });

    it('Las_tres_tarjetas_de_facturacion_son_botones_de_48_px', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);

        for (const id of ['alerta-recibidoSinFacturar', 'alerta-facturadoSinRecibir', 'alerta-facturasPorRevisar']) {
            const tarjeta = ids(fixture, id)[0];
            expect(tarjeta.tagName).withContext(id).toBe('BUTTON');
            expect(tarjeta.className).withContext(id).toContain('min-h-[48px]');
        }
    });

    it('La_tarjeta_Recibido_sin_facturar_abre_Back_Orders_con_su_filtro', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);
        const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

        ids(fixture, 'alerta-recibidoSinFacturar')[0].click();

        expect(navegar).toHaveBeenCalledOnceWith(['/administration/almacen/back-orders'], { queryParams: { facturacion: 'RecibidoSinFacturar' } });
    });

    it('La_tarjeta_Facturado_sin_recibir_abre_Back_Orders_con_su_filtro', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);
        const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

        ids(fixture, 'alerta-facturadoSinRecibir')[0].click();

        expect(navegar).toHaveBeenCalledOnceWith(['/administration/almacen/back-orders'], { queryParams: { facturacion: 'FacturadoSinRecibir' } });
    });

    it('Las_tarjetas_de_Back_Orders_llevan_la_sucursal_que_estan_contando', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);
        const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
        fixture.componentInstance.filtroSucursal = ' Querétaro ';

        ids(fixture, 'alerta-recibidoSinFacturar')[0].click();

        expect(navegar).toHaveBeenCalledOnceWith(['/administration/almacen/back-orders'], {
            queryParams: { facturacion: 'RecibidoSinFacturar', sucursal: 'Querétaro' }
        });
    });

    it('La_tarjeta_Facturas_por_revisar_abre_la_pestana_de_facturas', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);

        ids(fixture, 'alerta-facturasPorRevisar')[0].click();
        fixture.detectChanges();

        expect(ids(fixture, 'tab-facturas')[0].getAttribute('aria-selected')).toBe('true');
        expect(hay(fixture, 'app-almacen-facturas-por-revisar')).toBeTrue();
    });

    it('La_tarjeta_Facturas_por_revisar_vuelve_a_pedir_las_alertas_al_abrir_la_pestana', async () => {
        const fixture = await montar(ALERTAS_CON_FACTURACION);
        servicio.obtenerAlertas.calls.reset();

        ids(fixture, 'alerta-facturasPorRevisar')[0].click();
        fixture.detectChanges();

        expect(servicio.obtenerAlertas).toHaveBeenCalledTimes(1);
    });

    it('La_pestana_Facturas_por_revisar_muestra_el_listado_de_facturas', async () => {
        const fixture = await montar();

        ids(fixture, 'tab-facturas')[0].click();
        fixture.detectChanges();

        expect(ids(fixture, 'tab-facturas')[0].getAttribute('aria-selected')).toBe('true');
        expect(hay(fixture, 'app-almacen-facturas-por-revisar')).toBeTrue();
        expect(servicio.listarFacturas).toHaveBeenCalledTimes(1);
    });
});
