import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageEvent } from '@angular/material/paginator';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { Almacen, OrdenResumen, PaginaAlmacen } from '../almacen.types';
import { OrdenesListaComponent } from './ordenes-lista.component';

function ordenResumen(parcial: Partial<OrdenResumen> = {}): OrdenResumen {
    return {
        idSolicitud: 1234,
        folioOC: 'OC-1234',
        proveedor: 'Proveedor Ficticio SA de CV',
        sucursal: 'Querétaro',
        razonSocial: 'Empresa Ficticia SA de CV',
        moneda: 'MXN',
        proyectoCliente: 'Cliente Ficticio',
        fechaEmisionOc: '2026-12-01',
        estatusEntrega: 'Parcial',
        partidasCopiadas: true,
        partidasTotal: 2,
        partidasPendientes: 1,
        fechaCompromisoMasProxima: '2026-12-28',
        partidasSinCompromiso: 0,
        excesosPorAutorizar: 0,
        sinFactura: false,
        tieneRecepcionHeredada: false,
        facturasPorRevisar: 0,
        origenContpaq: false,
        empresaContpaq: null,
        ...parcial
    };
}

function pagina(items: OrdenResumen[], total = items.length, pag = 1, tam = 25): PaginaAlmacen<OrdenResumen> {
    return { total, pagina: pag, tam, items };
}

describe('OrdenesListaComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let router: Router;

    async function montar(
        respuesta: PaginaAlmacen<OrdenResumen> = pagina([]),
        error?: HttpErrorResponse,
        almacenes: Almacen[] = [],
        errorCatalogo?: HttpErrorResponse
    ): Promise<ComponentFixture<OrdenesListaComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['listarOrdenes', 'sucursalesAlmacen', 'obtenerAlertas', 'misPermisos']);
        servicio.misPermisos.and.returnValue(
            of({
                registrar: true,
                autorizar: false,
                compromisos: true,
                devoluciones: true,
                reflejo: false,
                alertas: false,
                catalogo: false,
                facturasRegistrar: false,
                facturasRevisar: false,
                importar: false
            })
        );
        servicio.obtenerAlertas.and.returnValue(
            of({
                vencidas: 0,
                sinFechaCompromiso: 0,
                excesosPorAutorizar: 0,
                sinFactura: 0,
                pendientesReflejar: 0,
                devolucionesAbiertas: 0,
                recibidoSinFacturar: 0,
                facturadoSinRecibir: 0,
                facturasPorRevisar: 0
            })
        );
        if (error) {
            servicio.listarOrdenes.and.returnValue(throwError(() => error));
        } else {
            servicio.listarOrdenes.and.returnValue(of(respuesta));
        }
        if (errorCatalogo) {
            servicio.sucursalesAlmacen.and.returnValue(throwError(() => errorCatalogo));
        } else {
            servicio.sucursalesAlmacen.and.returnValue(of(almacenes.flatMap((a) => (a.sucursal ? [a.sucursal] : []))));
        }

        await TestBed.configureTestingModule({
            imports: [OrdenesListaComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: AlmacenService, useValue: servicio }
            ]
        }).compileComponents();

        router = TestBed.inject(Router);
        const fixture = TestBed.createComponent(OrdenesListaComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<OrdenesListaComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Muestra_una_fila_por_OC_con_su_chip_de_estatus', async () => {
        const items = [
            ordenResumen({ idSolicitud: 1234, folioOC: 'OC-1234', estatusEntrega: 'Parcial', partidasPendientes: 1, partidasTotal: 2 }),
            ordenResumen({ idSolicitud: 1235, folioOC: 'OC-1235', proveedor: 'Proveedor Dos SA', estatusEntrega: 'Completa', partidasPendientes: 0, partidasTotal: 3 })
        ];
        const fixture = await montar(pagina(items));

        const filas = fixture.nativeElement.querySelectorAll('tbody tr');
        expect(filas.length).toBe(2);
        expect(filas[0].textContent).toContain('OC-1234');
        expect(filas[0].querySelector('[data-testid="chip-estatus"]')?.textContent?.trim()).toBe('Parcial');
        expect(filas[1].textContent).toContain('OC-1235');
        expect(filas[1].querySelector('[data-testid="chip-estatus"]')?.textContent?.trim()).toBe('Completa');
    });

    it('El_chip_Sin_abrir_aparece_cuando_estatusEntrega_es_null', async () => {
        const sinAbrir = ordenResumen({
            idSolicitud: 1240,
            folioOC: 'OC-1240',
            estatusEntrega: null,
            partidasCopiadas: false,
            partidasTotal: 0,
            partidasPendientes: 0,
            fechaCompromisoMasProxima: null
        });
        const fixture = await montar(pagina([sinAbrir]));

        const chip = fixture.nativeElement.querySelector('tbody tr [data-testid="chip-estatus"]') as HTMLElement | null;
        expect(chip).not.toBeNull();
        expect(chip?.textContent?.trim()).toBe('Sin abrir');
    });

    it('Cada_estatus_usa_su_color', async () => {
        const items = [
            ordenResumen({ idSolicitud: 1, folioOC: 'OC-1', estatusEntrega: 'Pendiente' }),
            ordenResumen({ idSolicitud: 2, folioOC: 'OC-2', estatusEntrega: 'Parcial' }),
            ordenResumen({ idSolicitud: 3, folioOC: 'OC-3', estatusEntrega: 'Completa' }),
            ordenResumen({ idSolicitud: 4, folioOC: 'OC-4', estatusEntrega: 'Vencida' }),
            ordenResumen({ idSolicitud: 5, folioOC: 'OC-5', estatusEntrega: null, partidasCopiadas: false })
        ];
        const fixture = await montar(pagina(items));

        const chips = Array.from(
            fixture.nativeElement.querySelectorAll('tbody tr [data-testid="chip-estatus"]')
        ) as HTMLElement[];
        expect(chips.length).toBe(5);
        expect(chips[0].className).toContain('bg-gray-');
        expect(chips[1].className).toContain('bg-amber-');
        expect(chips[2].className).toContain('bg-emerald-');
        expect(chips[3].className).toContain('bg-red-');
        expect(chips[4].className).toContain('bg-slate-');
    });

    it('Los_chips_de_alerta_solo_aparecen_cuando_corresponden', async () => {
        const sinAlertas = ordenResumen({
            idSolicitud: 10,
            folioOC: 'OC-10',
            partidasSinCompromiso: 0,
            sinFactura: false,
            excesosPorAutorizar: 0,
            tieneRecepcionHeredada: false
        });
        const conAlertas = ordenResumen({
            idSolicitud: 11,
            folioOC: 'OC-11',
            partidasSinCompromiso: 2,
            sinFactura: true,
            excesosPorAutorizar: 1,
            tieneRecepcionHeredada: true
        });
        const fixture = await montar(pagina([sinAlertas, conAlertas]));

        const filas = fixture.nativeElement.querySelectorAll('tbody tr');
        const textoSin = filas[0].textContent ?? '';
        expect(textoSin).not.toContain('Sin fecha compromiso');
        expect(textoSin).not.toContain('Sin factura');
        expect(textoSin).not.toContain('Exceso por autorizar');
        expect(textoSin).not.toContain('Recepción heredada');

        const textoCon = filas[1].textContent ?? '';
        expect(textoCon).toContain('Sin fecha compromiso');
        expect(textoCon).toContain('Sin factura');
        expect(textoCon).toContain('Exceso por autorizar');
        expect(textoCon).toContain('Recepción heredada');
    });

    it('Los_filtros_llaman_al_servicio_con_los_parametros', async () => {
        const fixture = await montar(pagina([]));
        servicio.listarOrdenes.calls.reset();

        const comp = fixture.componentInstance;
        comp.filtroTexto = 'OC-1234';
        comp.filtroProveedor = 'Proveedor Ficticio';
        comp.filtroSucursal = 'Querétaro';
        comp.filtroEstatus = 'Vencida';
        comp.filtroSinCompromiso = true;
        comp.filtroSinFactura = true;
        comp.pagina = 3;

        comp.aplicarFiltros();

        expect(servicio.listarOrdenes).toHaveBeenCalledWith({
            texto: 'OC-1234',
            proveedor: 'Proveedor Ficticio',
            sucursal: 'Querétaro',
            estatus: 'Vencida',
            sinCompromiso: true,
            sinFactura: true,
            pagina: 1,
            tam: 25
        });
    });

    it('Cambiar_de_pagina_pide_la_pagina', async () => {
        const fixture = await montar(pagina([ordenResumen()], 60, 1, 25));
        servicio.listarOrdenes.calls.reset();

        const evento: PageEvent = { pageIndex: 1, pageSize: 25, length: 60 };
        fixture.componentInstance.alCambiarPagina(evento);

        expect(servicio.listarOrdenes).toHaveBeenCalledWith(jasmine.objectContaining({
            pagina: 2,
            tam: 25
        }));
    });

    it('Clic_en_una_OC_navega_al_detalle', async () => {
        const fixture = await montar(pagina([ordenResumen({ idSolicitud: 1234, folioOC: 'OC-1234' })]));
        const navigateSpy = spyOn(router, 'navigate');

        const fila = fixture.nativeElement.querySelector('tbody tr') as HTMLElement;
        fila.click();

        expect(navigateSpy).toHaveBeenCalledWith(['/administration/almacen/orden', 1234]);
    });

    it('Un_error_del_API_muestra_el_mensaje', async () => {
        const err = new HttpErrorResponse({
            status: 400,
            error: { mensaje: 'El estatus indicado no es válido.', faltantes: null }
        });
        const fixture = await montar(pagina([]), err);

        expect(texto(fixture)).toContain('El estatus indicado no es válido.');
    });

    it('Sin_resultados_muestra_el_estado_vacio', async () => {
        const fixture = await montar(pagina([]));

        expect(texto(fixture)).toContain('No se encontraron órdenes de compra');
    });

    it('Las_fechas_de_calendario_se_muestran_sin_desplazamiento', async () => {
        const fixture = await montar(pagina([
            ordenResumen({ fechaEmisionOc: '2026-12-01', fechaCompromisoMasProxima: '2026-12-28' })
        ]));

        const filaTexto = fixture.nativeElement.querySelector('tbody tr')?.textContent ?? '';
        expect(filaTexto).toContain('01/12/2026');
        expect(filaTexto).toContain('28/12/2026');
    });

    it('El_filtro_de_sucursal_ofrece_las_sucursales_conocidas', async () => {
        const almacenes: Almacen[] = [
            { idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: 'Querétaro', activo: true },
            { idAlmacen: 6, codigoContpaq: 6, nombre: 'Puebla', sucursal: 'Puebla', activo: true },
            { idAlmacen: 2, codigoContpaq: 2, nombre: 'Santa Julia', sucursal: null, activo: true }
        ];
        const items = [
            ordenResumen({ idSolicitud: 1, folioOC: 'OC-1', sucursal: 'querétaro' }),
            ordenResumen({ idSolicitud: 2, folioOC: 'OC-2', sucursal: 'Hidalgo' })
        ];
        const fixture = await montar(pagina(items), undefined, almacenes);

        expect(servicio.sucursalesAlmacen).toHaveBeenCalled();
        const selectSucursal = fixture.nativeElement.querySelector('[data-testid="filtro-sucursal"]');
        expect(selectSucursal).not.toBeNull();
        expect(selectSucursal.tagName.toLowerCase()).toBe('mat-select');
        expect(fixture.componentInstance.opcionesSucursal).toEqual(['Hidalgo', 'Puebla', 'Querétaro']);
    });

    it('Si_el_catalogo_falla_la_lista_sigue_funcionando_con_las_sucursales_cargadas', async () => {
        const errCatalogo = new HttpErrorResponse({ status: 500, error: { mensaje: 'Fallo catálogo' } });
        const items = [
            ordenResumen({ idSolicitud: 1, folioOC: 'OC-1', sucursal: 'Querétaro' }),
            ordenResumen({ idSolicitud: 2, folioOC: 'OC-2', sucursal: 'Puebla' })
        ];
        const fixture = await montar(pagina(items), undefined, [], errCatalogo);

        expect(fixture.componentInstance.errorMensaje).toBeNull();
        expect(fixture.componentInstance.ordenes.length).toBe(2);
        expect(fixture.componentInstance.opcionesSucursal).toEqual(['Puebla', 'Querétaro']);
    });

    it('El_chip_de_la_lista_aparece_solo_con_facturasPorRevisar_mayor_a_cero', async () => {
        const sinFacturas = ordenResumen({ idSolicitud: 20, folioOC: 'OC-20', facturasPorRevisar: 0 });
        const conFacturas = ordenResumen({ idSolicitud: 21, folioOC: 'OC-21', facturasPorRevisar: 2 });
        const fixture = await montar(pagina([sinFacturas, conFacturas]));

        const filas = fixture.nativeElement.querySelectorAll('tbody tr');
        expect(filas[0].querySelector('[data-testid="chip-facturas-revisar"]')).toBeNull();
        const chip = filas[1].querySelector('[data-testid="chip-facturas-revisar"]');
        expect(chip).not.toBeNull();
        expect(chip?.textContent).toContain('Facturas por revisar (2)');
    });
});
