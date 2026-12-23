import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle, ResultadoRechazarLinea, ResultadoSincronizacion } from '../almacen.types';
import { CompromisoDialogResult } from '../compromiso-dialog/compromiso-dialog.component';
import { MotivoDialogResult } from '../motivo-dialog/motivo-dialog.component';
import { EquivalenciasDialogComponent } from './equivalencias/equivalencias-dialog.component';
import { RegistrarRecepcionDialogResult } from '../registrar-recepcion/registrar-recepcion-dialog.component';
import { OrdenDetalleComponent } from './orden-detalle.component';

/** JSON exacto del contrato §4 (v1.2). */
function ordenDetalleContrato(parcial: Partial<OrdenDetalle> = {}): OrdenDetalle {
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
        sinFactura: true,
        tieneRecepcionHeredada: false,
        facturasPorRevisar: 0,
        origenContpaq: false,
        empresaContpaq: null,
        requiereSincronizar: false,
        puedeRecibir: true,
        recepcionHeredada: null,
        permisos: {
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
        },
        partidas: [
            {
                idOcPartida: 11,
                numeroPartida: 1,
                codigoProducto: 'INT-0001',
                descripcion: 'Interruptor termomagnético 3P 63A',
                unidad: 'PZA',
                empresa: 'Fisica',
                cantidadSolicitada: 10,
                precioUnitario: 250.5,
                importeTotal: 2505,
                cantidadRecibida: 6,
                cantidadDevuelta: 0,
                cantidadNeta: 6,
                cantidadPendiente: 4,
                cantidadPorAutorizar: 0,
                saldoCerrado: 0,
                cerrada: false,
                cierreMotivo: null,
                fechaCompromiso: '2026-12-28',
                estatus: 'Parcial',
                cantidadFacturada: 0,
                cantidadPendienteFacturar: 10,
                estatusFacturacion: 'SinFacturar'
            },
            {
                idOcPartida: 12,
                numeroPartida: 2,
                codigoProducto: 'CAB-0007',
                descripcion: 'Cable THW 12 AWG rojo (rollo 100 m)',
                unidad: 'ROL',
                empresa: 'Fisica',
                cantidadSolicitada: 2,
                precioUnitario: 1800,
                importeTotal: 3600,
                cantidadRecibida: 2,
                cantidadDevuelta: 0,
                cantidadNeta: 2,
                cantidadPendiente: 0,
                cantidadPorAutorizar: 0,
                saldoCerrado: 0,
                cerrada: false,
                cierreMotivo: null,
                fechaCompromiso: '2026-12-28',
                estatus: 'Completa',
                cantidadFacturada: 0,
                cantidadPendienteFacturar: 2,
                estatusFacturacion: 'SinFacturar'
            }
        ],
        recepciones: [
            {
                idRecepcion: 55,
                idSolicitud: 1234,
                folioOC: 'OC-1234',
                fechaRecepcionUtc: '2026-12-22T16:30:00Z',
                almacen: { idAlmacen: 3, nombre: 'El Carmen' },
                recibioUsuarioId: 10,
                recibioNombre: 'Usuario Ficticio',
                facturaReferencia: null,
                sinFactura: true,
                observaciones: null,
                anulada: false,
                anuladaMotivo: null,
                reflejadoContpaq: false,
                folioContpaq: null,
                fechaReflejadoUtc: null,
                archivosCount: 1,
                partidas: [
                    {
                        idRecepcionPartida: 101,
                        idOcPartida: 11,
                        numeroPartida: 1,
                        codigoProducto: 'INT-0001',
                        cantidadRecibida: 6,
                        estadoFisico: 'Bueno',
                        observaciones: null,
                        estatus: 'Aceptada',
                        esExceso: false,
                        motivoResolucion: null
                    },
                    {
                        idRecepcionPartida: 102,
                        idOcPartida: 12,
                        numeroPartida: 2,
                        codigoProducto: 'CAB-0007',
                        cantidadRecibida: 2,
                        estadoFisico: 'Bueno',
                        observaciones: null,
                        estatus: 'Aceptada',
                        esExceso: false,
                        motivoResolucion: null
                    }
                ]
            }
        ],
        devoluciones: [],
        facturas: [],
        ...parcial
    };
}

describe('OrdenDetalleComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let router: Router;
    let navigateSpy: jasmine.Spy;

    async function montar(
        orden: OrdenDetalle = ordenDetalleContrato(),
        error?: HttpErrorResponse,
        idParam = '1234'
    ): Promise<ComponentFixture<OrdenDetalleComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'obtenerOrden',
            'sincronizarPartidas',
            'cerrarSaldo',
            'reabrirSaldo',
            'autorizarLinea',
            'rechazarLinea',
            'anularRecepcion'
        ]);
        if (error) {
            servicio.obtenerOrden.and.returnValue(throwError(() => error));
        } else {
            servicio.obtenerOrden.and.returnValue(of(orden));
        }

        await TestBed.configureTestingModule({
            imports: [OrdenDetalleComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        paramMap: of(convertToParamMap({ idSolicitud: idParam })),
                        snapshot: { paramMap: convertToParamMap({ idSolicitud: idParam }) }
                    }
                },
                { provide: AlmacenService, useValue: servicio }
            ]
        }).compileComponents();

        router = TestBed.inject(Router);
        navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

        const fixture = TestBed.createComponent(OrdenDetalleComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<OrdenDetalleComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Muestra_las_partidas_con_sus_cantidades', async () => {
        const orden = ordenDetalleContrato();
        orden.partidas[0] = {
            ...orden.partidas[0],
            cantidadSolicitada: 10,
            cantidadRecibida: 7,
            cantidadDevuelta: 1,
            cantidadNeta: 6,
            cantidadPendiente: 4,
            cantidadPorAutorizar: 2
        };
        const fixture = await montar(orden);

        const filas = fixture.nativeElement.querySelectorAll('[data-testid="fila-partida"]');
        expect(filas.length).toBe(2);

        const fila1 = (filas[0].textContent ?? '').replace(/\s+/g, ' ');
        expect(fila1).toContain('INT-0001');
        expect(fila1).toContain('Interruptor termomagnético 3P 63A');
        expect(fila1).toContain('PZA');
        expect(fila1).toContain('10');
        expect(fila1).toContain('7');
        expect(fila1).toContain('1');
        expect(fila1).toContain('6');
        expect(fila1).toContain('4');
        expect(fila1).toContain('2');
        expect(fila1).toContain('Parcial');

        const fila2 = (filas[1].textContent ?? '').replace(/\s+/g, ' ');
        expect(fila2).toContain('CAB-0007');
        expect(fila2).toContain('Cable THW 12 AWG rojo (rollo 100 m)');
        expect(fila2).toContain('ROL');
        expect(fila2).toContain('Completa');
    });

    it('El_historial_de_una_partida_lista_solo_sus_lineas', async () => {
        const base = ordenDetalleContrato();
        const orden = ordenDetalleContrato({
            recepciones: [
                base.recepciones[0],
                {
                    ...base.recepciones[0],
                    idRecepcion: 56,
                    fechaRecepcionUtc: '2026-12-23T18:00:00Z',
                    facturaReferencia: 'FAC-200',
                    sinFactura: false,
                    partidas: [
                        {
                            idRecepcionPartida: 103,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 4,
                            estadoFisico: 'Bueno',
                            observaciones: null,
                            estatus: 'Aceptada',
                            esExceso: false,
                            motivoResolucion: null
                        },
                        {
                            idRecepcionPartida: 104,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 1,
                            estadoFisico: 'Bueno',
                            observaciones: 'Pieza extra',
                            estatus: 'PendienteAutorizacion',
                            esExceso: true,
                            motivoResolucion: null
                        }
                    ]
                }
            ]
        });

        const fixture = await montar(orden);
        const comp = fixture.componentInstance;

        const historialP11 = comp.historialDePartida(11);
        expect(historialP11.length).toBe(3);
        expect(historialP11.map((h) => h.linea.idRecepcionPartida)).toEqual([101, 103, 104]);

        const historialP12 = comp.historialDePartida(12);
        expect(historialP12.length).toBe(1);
        expect(historialP12[0].linea.idRecepcionPartida).toBe(102);

        comp.alternarHistorial(11);
        fixture.detectChanges();

        const panel = fixture.nativeElement.querySelector('[data-testid="historial-partida-11"]') as HTMLElement | null;
        expect(panel).not.toBeNull();
        const txt = (panel?.textContent ?? '').replace(/\s+/g, ' ');
        expect(txt).toContain('INT-0001');
        expect(txt).toContain('Pieza extra');
        expect(txt).not.toContain('CAB-0007');
    });

    it('Muestra_el_banner_de_recepcion_heredada_y_oculta_Recibir', async () => {
        const orden = ordenDetalleContrato({
            tieneRecepcionHeredada: true,
            puedeRecibir: false,
            recepcionHeredada: { idRecepcion: 9, fechaRecepcion: '2026-11-15' }
        });
        const fixture = await montar(orden);

        const banner = fixture.nativeElement.querySelector('[data-testid="banner-recepcion-heredada"]');
        expect(banner).not.toBeNull();
        expect(banner.textContent).toContain('Recepción heredada');
        expect(banner.textContent).toContain('15/11/2026');

        const btnRecibir = fixture.nativeElement.querySelector('[data-testid="btn-registrar-recepcion"]');
        expect(btnRecibir).toBeNull();
    });

    it('Muestra_el_banner_de_sincronizar_cuando_requiereSincronizar', async () => {
        const orden = ordenDetalleContrato({
            estatusEntrega: null,
            partidasCopiadas: false,
            partidasTotal: 0,
            partidasPendientes: 0,
            requiereSincronizar: true,
            puedeRecibir: false,
            partidas: [],
            recepciones: []
        });
        const fixture = await montar(orden);

        const banner = fixture.nativeElement.querySelector('[data-testid="banner-sincronizar"]');
        expect(banner).not.toBeNull();
        expect(banner.textContent).toContain('Actualiza las partidas desde CONTPAQi');
    });

    it('Oculta_los_botones_que_el_usuario_no_puede_usar', async () => {
        const orden = ordenDetalleContrato({
            puedeRecibir: true,
            permisos: {
                registrar: false,
                autorizar: false,
                compromisos: false,
                devoluciones: false,
                reflejo: false,
                alertas: false,
                catalogo: false,
                facturasRegistrar: false,
                facturasRevisar: false,
                importar: false
            }
        });
        const fixture = await montar(orden);

        expect(fixture.nativeElement.querySelector('[data-testid="btn-registrar-recepcion"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-sincronizar"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-compromiso"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-anular-recepcion"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-cerrar-saldo"]')).toBeNull();
    });

    it('Las_fechas_de_calendario_no_se_corren_un_dia', async () => {
        const orden = ordenDetalleContrato({
            fechaEmisionOc: '2026-12-01',
            fechaCompromisoMasProxima: '2026-12-28'
        });
        const fixture = await montar(orden);

        const contenido = texto(fixture);
        expect(contenido).toContain('01/12/2026');
        expect(contenido).toContain('28/12/2026');
        expect(contenido).not.toContain('30/11/2026');
        expect(contenido).not.toContain('27/12/2026');
    });

    it('Las_marcas_de_tiempo_se_muestran_en_hora_de_Mexico', async () => {
        const base = ordenDetalleContrato();
        const orden = ordenDetalleContrato({
            recepciones: [
                {
                    ...base.recepciones[0],
                    idRecepcion: 55,
                    fechaRecepcionUtc: '2026-12-22T16:30:00Z'
                },
                {
                    ...base.recepciones[0],
                    idRecepcion: 56,
                    fechaRecepcionUtc: '2026-12-22T02:30:00Z'
                }
            ]
        });
        const fixture = await montar(orden);

        const fecha55 = fixture.nativeElement.querySelector('[data-testid="fecha-recepcion-55"]')?.textContent ?? '';
        const fecha56 = fixture.nativeElement.querySelector('[data-testid="fecha-recepcion-56"]')?.textContent ?? '';
        expect(fecha55).toContain('22/12/2026 10:30');
        expect(fecha56).toContain('21/12/2026 20:30');
    });

    it('Una_OC_inexistente_404_regresa_a_la_lista', async () => {
        const err404 = new HttpErrorResponse({
            status: 404,
            error: { mensaje: 'Orden de compra no encontrada.', faltantes: null }
        });
        await montar(ordenDetalleContrato(), err404);

        expect(navigateSpy).toHaveBeenCalledWith(['/administration/almacen']);
    });

    it('Muestra_chips_de_recepciones_sin_factura_anulada_y_reflejada', async () => {
        const base = ordenDetalleContrato();
        const orden = ordenDetalleContrato({
            recepciones: [
                {
                    ...base.recepciones[0],
                    idRecepcion: 55,
                    sinFactura: true,
                    anulada: false,
                    reflejadoContpaq: false
                },
                {
                    ...base.recepciones[0],
                    idRecepcion: 56,
                    facturaReferencia: 'FAC-100',
                    sinFactura: false,
                    anulada: true,
                    anuladaMotivo: 'Error de captura',
                    reflejadoContpaq: false
                },
                {
                    ...base.recepciones[0],
                    idRecepcion: 57,
                    facturaReferencia: 'FAC-101',
                    sinFactura: false,
                    anulada: false,
                    reflejadoContpaq: true,
                    folioContpaq: 'ENT-9001',
                    fechaReflejadoUtc: '2026-12-23T15:00:00Z'
                }
            ]
        });
        const fixture = await montar(orden);

        const rec55 = fixture.nativeElement.querySelector('[data-testid="recepcion-55"]')?.textContent ?? '';
        const rec56 = fixture.nativeElement.querySelector('[data-testid="recepcion-56"]')?.textContent ?? '';
        const rec57 = fixture.nativeElement.querySelector('[data-testid="recepcion-57"]')?.textContent ?? '';

        expect(rec55).toContain('Sin factura');
        expect(rec56).toContain('Anulada');
        expect(rec56).toContain('Error de captura');
        expect(rec57).toContain('Reflejada');
        expect(rec57).toContain('ENT-9001');
    });

    it('Al_cerrar_recepcion_con_exito_actualiza_la_orden_en_detalle', async () => {
        const ordenInicial = ordenDetalleContrato({ estatusEntrega: 'Parcial' });
        const ordenActualizada = ordenDetalleContrato({ estatusEntrega: 'Completa', partidasPendientes: 0 });
        const fixture = await montar(ordenInicial);

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const resultado: RegistrarRecepcionDialogResult = {
            orden: ordenActualizada,
            resultado: {
                idRecepcion: 58,
                idsLineasConExceso: [],
                estatusEntrega: 'Completa',
                orden: ordenActualizada
            }
        };
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, RegistrarRecepcionDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-registrar-recepcion"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.orden?.estatusEntrega).toBe('Completa');
        expect(texto(fixture)).toContain('Recepción registrada correctamente.');
    });

    it('Tras_registrar_una_recepcion_con_linea_danada_el_aviso_menciona_Devolver', async () => {
        const base = ordenDetalleContrato();
        const nueva = {
            ...base.recepciones[0],
            idRecepcion: 58,
            partidas: [{ ...base.recepciones[0].partidas[0], idRecepcionPartida: 301, estadoFisico: 'Danado' as const }]
        };
        const ordenActualizada = ordenDetalleContrato({ recepciones: [...base.recepciones, nueva] });
        const fixture = await montar(base);
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () =>
                of({
                    orden: ordenActualizada,
                    resultado: { idRecepcion: 58, idsLineasConExceso: [], estatusEntrega: 'Parcial', orden: ordenActualizada }
                })
        } as MatDialogRef<unknown, RegistrarRecepcionDialogResult>);

        fixture.componentInstance.abrirRegistrarRecepcion();
        fixture.detectChanges();

        expect(texto(fixture)).toContain('Recepción registrada correctamente.');
        expect(fixture.componentInstance.avisoMensaje).toContain('Devolver');
    });

    it('Tras_registrar_una_recepcion_sin_lineas_danadas_el_aviso_no_menciona_Devolver', async () => {
        const base = ordenDetalleContrato();
        const fixture = await montar(base);
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () =>
                of({
                    orden: base,
                    resultado: { idRecepcion: base.recepciones[0].idRecepcion, idsLineasConExceso: [], estatusEntrega: 'Parcial', orden: base }
                })
        } as MatDialogRef<unknown, RegistrarRecepcionDialogResult>);

        fixture.componentInstance.abrirRegistrarRecepcion();

        expect(fixture.componentInstance.avisoMensaje).toBe('Recepción registrada correctamente.');
    });

    it('Al_cerrar_recepcion_con_409_recarga_la_orden_y_muestra_el_mensaje', async () => {
        const ordenInicial = ordenDetalleContrato();
        const fixture = await montar(ordenInicial);
        servicio.obtenerOrden.calls.reset();

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ recargar: true, mensaje: 'La partida 1 está cerrada.' })
        } as MatDialogRef<unknown, RegistrarRecepcionDialogResult>);

        fixture.componentInstance.abrirRegistrarRecepcion();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledWith(1234);
        expect(texto(fixture)).toContain('La partida 1 está cerrada.');
    });

    it('Informa_las_partidas_omitidas_por_estar_cerradas', async () => {
        const base = ordenDetalleContrato();
        base.partidas[1] = {
            ...base.partidas[1],
            cerrada: true,
            cierreMotivo: 'Descontinuado'
        };
        const fixture = await montar(base);

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () =>
                of({
                    orden: base,
                    omitidas: [12],
                    limpiada: false
                } as CompromisoDialogResult)
        } as MatDialogRef<unknown, CompromisoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-compromiso"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        const contenido = texto(fixture);
        expect(contenido).toContain('omitieron');
        expect(contenido).toContain('#2');
        expect(contenido).toContain('CAB-0007');
    });

    it('Cerrar_saldo_confirma_y_recarga_la_OC', async () => {
        const base = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true }
        });
        const ordenCerrada = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true },
            estatusEntrega: 'Completa',
            partidasPendientes: 0
        });
        ordenCerrada.partidas[0] = {
            ...ordenCerrada.partidas[0],
            cerrada: true,
            cierreMotivo: 'Proveedor sin existencias',
            cantidadPendiente: 0,
            saldoCerrado: 4,
            estatus: 'Completa'
        };

        const fixture = await montar(base);
        servicio.cerrarSaldo.and.returnValue(of(ordenCerrada));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () =>
                of({ confirmado: true, texto: 'Proveedor sin existencias' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-cerrar-saldo"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.cerrarSaldo).toHaveBeenCalledWith(1234, 11, 'Proveedor sin existencias');
        expect(fixture.componentInstance.orden?.estatusEntrega).toBe('Completa');
        expect(fixture.componentInstance.orden?.partidas[0].cerrada).toBeTrue();
    });

    it('Reabrir_saldo_pide_confirmacion', async () => {
        const base = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true }
        });
        base.partidas[0] = {
            ...base.partidas[0],
            cerrada: true,
            cierreMotivo: 'Cierre previo',
            cantidadPendiente: 0,
            saldoCerrado: 4,
            estatus: 'Completa'
        };
        const ordenReabierta = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true }
        });

        const fixture = await montar(base);
        servicio.reabrirSaldo.and.returnValue(of(ordenReabierta));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValues(
            {
                afterClosed: () => of(undefined)
            } as MatDialogRef<unknown, MotivoDialogResult>,
            {
                afterClosed: () => of({ confirmado: true, texto: '' } as MotivoDialogResult)
            } as MatDialogRef<unknown, MotivoDialogResult>
        );

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-reabrir-saldo"]') as HTMLButtonElement;
        // Primero cancela: no llama al API
        btn.click();
        fixture.detectChanges();
        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.reabrirSaldo).not.toHaveBeenCalled();

        // Luego confirma: llama a reabrirSaldo y actualiza la OC
        btn.click();
        fixture.detectChanges();
        expect(openSpy).toHaveBeenCalledTimes(2);
        expect(servicio.reabrirSaldo).toHaveBeenCalledWith(1234, 11);
        expect(fixture.componentInstance.orden?.partidas[0].cerrada).toBeFalse();
    });

    it('Actualizar_desde_CONTPAQi_muestra_advertencias_y_recarga', async () => {
        const ordenInicial = ordenDetalleContrato({
            estatusEntrega: null,
            partidasCopiadas: false,
            requiereSincronizar: true,
            partidas: []
        });
        const ordenActualizada = ordenDetalleContrato();
        const respuesta: ResultadoSincronizacion = {
            creadas: 2,
            actualizadas: 0,
            retiradas: 0,
            advertencias: ['La partida 1 conservó su cantidad solicitada igual a la neta.'],
            orden: ordenActualizada
        };

        const fixture = await montar(ordenInicial);
        servicio.sincronizarPartidas.and.returnValue(of(respuesta));

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-sincronizar"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.sincronizarPartidas).toHaveBeenCalledWith(1234);
        expect(fixture.componentInstance.orden?.partidasCopiadas).toBeTrue();
        expect(fixture.componentInstance.orden?.partidas.length).toBe(2);
        expect(texto(fixture)).toContain('La partida 1 conservó su cantidad solicitada igual a la neta.');
    });

    it('Un_409_de_sincronizacion_muestra_el_mensaje', async () => {
        const err409 = new HttpErrorResponse({
            status: 409,
            error: {
                mensaje: 'La partida 1 ya tiene movimientos y cambió su código en CONTPAQi.',
                faltantes: null
            }
        });
        const fixture = await montar();
        servicio.obtenerOrden.calls.reset();
        servicio.sincronizarPartidas.and.returnValue(throwError(() => err409));

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-sincronizar"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledWith(1234);
        expect(texto(fixture)).toContain('La partida 1 ya tiene movimientos y cambió su código en CONTPAQi.');
    });

    it('Las_lineas_PendienteAutorizacion_muestran_Autorizar_y_Rechazar_solo_con_permiso', async () => {
        const base = ordenDetalleContrato();
        const recepcionConExceso = {
            ...base.recepciones[0],
            partidas: [
                base.recepciones[0].partidas[0],
                {
                    idRecepcionPartida: 104,
                    idOcPartida: 11,
                    numeroPartida: 1,
                    codigoProducto: 'INT-0001',
                    cantidadRecibida: 2,
                    estadoFisico: 'Bueno' as const,
                    observaciones: 'Excedente de caja',
                    estatus: 'PendienteAutorizacion' as const,
                    esExceso: true,
                    motivoResolucion: null
                }
            ]
        };

        // Sin permiso autorizar: ocultos
        const fixtureSin = await montar(
            ordenDetalleContrato({
                excesosPorAutorizar: 1,
                permisos: { ...base.permisos, autorizar: false },
                recepciones: [recepcionConExceso]
            })
        );
        expect(fixtureSin.nativeElement.querySelectorAll('[data-testid="btn-autorizar-linea"]').length).toBe(0);
        expect(fixtureSin.nativeElement.querySelectorAll('[data-testid="btn-rechazar-linea"]').length).toBe(0);

        // Con permiso autorizar: solo en la línea PendienteAutorizacion (no en la Aceptada)
        TestBed.resetTestingModule();
        const fixtureCon = await montar(
            ordenDetalleContrato({
                excesosPorAutorizar: 1,
                permisos: { ...base.permisos, autorizar: true },
                recepciones: [recepcionConExceso]
            })
        );
        expect(fixtureCon.nativeElement.querySelectorAll('[data-testid="btn-autorizar-linea"]').length).toBe(1);
        expect(fixtureCon.nativeElement.querySelectorAll('[data-testid="btn-rechazar-linea"]').length).toBe(1);
    });

    it('Autorizar_recarga_la_OC', async () => {
        const base = ordenDetalleContrato();
        const ordenConExceso = ordenDetalleContrato({
            excesosPorAutorizar: 1,
            permisos: { ...base.permisos, autorizar: true },
            recepciones: [
                {
                    ...base.recepciones[0],
                    partidas: [
                        {
                            idRecepcionPartida: 104,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 2,
                            estadoFisico: 'Bueno',
                            observaciones: null,
                            estatus: 'PendienteAutorizacion',
                            esExceso: true,
                            motivoResolucion: null
                        }
                    ]
                }
            ]
        });
        const ordenAutorizada = ordenDetalleContrato({
            excesosPorAutorizar: 0,
            estatusEntrega: 'Completa',
            partidasPendientes: 0,
            permisos: { ...base.permisos, autorizar: true }
        });

        const fixture = await montar(ordenConExceso);
        servicio.autorizarLinea.and.returnValue(of(ordenAutorizada));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Aprobado por gerencia' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-autorizar-linea"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.autorizarLinea).toHaveBeenCalledWith(104, 'Aprobado por gerencia');
        expect(fixture.componentInstance.orden?.estatusEntrega).toBe('Completa');
        expect(fixture.componentInstance.orden?.excesosPorAutorizar).toBe(0);
    });

    it('Rechazar_pide_motivo_y_avisa_que_se_creo_la_devolucion', async () => {
        const base = ordenDetalleContrato();
        const ordenConExceso = ordenDetalleContrato({
            excesosPorAutorizar: 1,
            permisos: { ...base.permisos, autorizar: true },
            recepciones: [
                {
                    ...base.recepciones[0],
                    partidas: [
                        {
                            idRecepcionPartida: 104,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 2,
                            estadoFisico: 'Bueno',
                            observaciones: null,
                            estatus: 'PendienteAutorizacion',
                            esExceso: true,
                            motivoResolucion: null
                        }
                    ]
                }
            ]
        });
        const ordenRechazada = ordenDetalleContrato({
            excesosPorAutorizar: 0,
            permisos: { ...base.permisos, autorizar: true }
        });
        const respuesta: ResultadoRechazarLinea = {
            idDevolucion: 77,
            orden: ordenRechazada
        };

        const fixture = await montar(ordenConExceso);
        servicio.rechazarLinea.and.returnValue(of(respuesta));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'No se solicitó cantidad extra' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-rechazar-linea"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.rechazarLinea).toHaveBeenCalledWith(104, 'No se solicitó cantidad extra');
        expect(fixture.componentInstance.orden?.excesosPorAutorizar).toBe(0);
        const contenido = texto(fixture);
        expect(contenido).toContain('devolución');
        expect(contenido).toContain('#77');
    });

    it('Anular_pide_motivo_y_recarga', async () => {
        const base = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true }
        });
        const ordenAnulada = ordenDetalleContrato({
            permisos: { ...base.permisos, autorizar: true },
            estatusEntrega: 'Pendiente',
            recepciones: [
                {
                    ...base.recepciones[0],
                    anulada: true,
                    anuladaMotivo: 'Captura duplicada por error'
                }
            ]
        });

        const fixture = await montar(base);
        servicio.anularRecepcion.and.returnValue(of(ordenAnulada));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Captura duplicada por error' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-anular-recepcion"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.anularRecepcion).toHaveBeenCalledWith(55, 'Captura duplicada por error');
        expect(fixture.componentInstance.orden?.recepciones[0].anulada).toBeTrue();
        expect(fixture.componentInstance.orden?.estatusEntrega).toBe('Pendiente');
    });

    it('Una_recepcion_anulada_se_muestra_tachada_y_sin_acciones', async () => {
        const base = ordenDetalleContrato();
        const orden = ordenDetalleContrato({
            permisos: { ...base.permisos, autorizar: true },
            recepciones: [
                {
                    ...base.recepciones[0],
                    idRecepcion: 55,
                    anulada: true,
                    anuladaMotivo: 'Error de captura',
                    partidas: [
                        {
                            idRecepcionPartida: 104,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 2,
                            estadoFisico: 'Bueno',
                            observaciones: null,
                            estatus: 'PendienteAutorizacion',
                            esExceso: true,
                            motivoResolucion: null
                        }
                    ]
                }
            ]
        });

        const fixture = await montar(orden);
        const recEl = fixture.nativeElement.querySelector('[data-testid="recepcion-55"]') as HTMLElement;
        expect(recEl).not.toBeNull();
        expect(recEl.querySelector('.line-through')).not.toBeNull();
        expect(recEl.querySelector('[data-testid="btn-anular-recepcion"]')).toBeNull();
        expect(recEl.querySelector('[data-testid="btn-autorizar-linea"]')).toBeNull();
        expect(recEl.querySelector('[data-testid="btn-rechazar-linea"]')).toBeNull();
    });

    it('Un_409_al_anular_por_devoluciones_muestra_el_mensaje', async () => {
        const base = ordenDetalleContrato({
            permisos: { ...ordenDetalleContrato().permisos, autorizar: true }
        });
        const err409 = new HttpErrorResponse({
            status: 409,
            error: {
                mensaje: 'No se puede anular la recepción porque tiene devoluciones activas ligadas.',
                faltantes: null
            }
        });

        const fixture = await montar(base);
        servicio.obtenerOrden.calls.reset();
        servicio.anularRecepcion.and.returnValue(throwError(() => err409));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Intento de anulación con devolución' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-anular-recepcion"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledWith(1234);
        expect(texto(fixture)).toContain(
            'No se puede anular la recepción porque tiene devoluciones activas ligadas.'
        );
    });

    it('Un_409_al_autorizar_recarga_la_OC_y_muestra_el_mensaje', async () => {
        const base = ordenDetalleContrato();
        const ordenConExceso = ordenDetalleContrato({
            excesosPorAutorizar: 1,
            permisos: { ...base.permisos, autorizar: true },
            recepciones: [
                {
                    ...base.recepciones[0],
                    partidas: [
                        {
                            idRecepcionPartida: 104,
                            idOcPartida: 11,
                            numeroPartida: 1,
                            codigoProducto: 'INT-0001',
                            cantidadRecibida: 2,
                            estadoFisico: 'Bueno',
                            observaciones: null,
                            estatus: 'PendienteAutorizacion',
                            esExceso: true,
                            motivoResolucion: null
                        }
                    ]
                }
            ]
        });
        const err409 = new HttpErrorResponse({
            status: 409,
            error: {
                mensaje: 'La línea de exceso ya fue resuelta por otro usuario.',
                faltantes: null
            }
        });

        const fixture = await montar(ordenConExceso);
        servicio.obtenerOrden.calls.reset();
        servicio.autorizarLinea.and.returnValue(throwError(() => err409));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: '' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-autorizar-linea"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledWith(1234);
        expect(texto(fixture)).toContain('La línea de exceso ya fue resuelta por otro usuario.');
    });

    function ordenConFacturacion(): OrdenDetalle {
        const orden = ordenDetalleContrato();
        orden.partidas[0] = {
            ...orden.partidas[0],
            cantidadFacturada: 4,
            cantidadPendienteFacturar: 6,
            estatusFacturacion: 'Parcial'
        };
        orden.partidas[1] = {
            ...orden.partidas[1],
            cantidadFacturada: 3,
            cantidadPendienteFacturar: 0,
            estatusFacturacion: 'Excedida'
        };
        return orden;
    }

    it('La_tabla_de_partidas_muestra_facturada_pendiente_de_facturar_y_su_chip', async () => {
        const fixture = await montar(ordenConFacturacion());
        const raiz = fixture.nativeElement as HTMLElement;

        const encabezados = Array.from(raiz.querySelectorAll('thead th')).map((th) => (th.textContent ?? '').trim());
        expect(encabezados).toContain('Facturada');
        expect(encabezados).toContain('Pend. facturar');
        expect(encabezados).toContain('Facturación');

        const filas = raiz.querySelectorAll('[data-testid="fila-partida"]');
        const celdas1 = Array.from(filas[0].querySelectorAll('[data-testid^="celda-fact-"]')).map((c) => (c.textContent ?? '').trim());
        expect(celdas1).toEqual(['4', '6']);
        expect((filas[0].querySelector('[data-testid="chip-facturacion"]')?.textContent ?? '').trim()).toBe('Facturada parcial');

        const celdas2 = Array.from(filas[1].querySelectorAll('[data-testid^="celda-fact-"]')).map((c) => (c.textContent ?? '').trim());
        expect(celdas2).toEqual(['3', '0']);
        expect((filas[1].querySelector('[data-testid="chip-facturacion"]')?.textContent ?? '').trim()).toBe('Facturada de más');
    });

    it('El_chip_de_facturacion_lleva_el_color_de_su_estatus', async () => {
        const fixture = await montar(ordenConFacturacion());
        const chips = Array.from(
            (fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="fila-partida"] [data-testid="chip-facturacion"]')
        );

        expect(chips[0].className).toContain('amber');
        expect(chips[1].className).toContain('red');
    });

    it('Las_tarjetas_del_celular_muestran_la_facturacion_de_cada_partida', async () => {
        const fixture = await montar(ordenConFacturacion());
        const tarjetas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="tarjeta-partida"]'));

        const valor = (t: Element, id: string) => (t.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').trim();
        expect(valor(tarjetas[0], 'movil-fact-facturada')).toBe('4');
        expect(valor(tarjetas[0], 'movil-fact-pendiente')).toBe('6');
        expect(valor(tarjetas[1], 'movil-fact-facturada')).toBe('3');
        expect(valor(tarjetas[1], 'movil-fact-pendiente')).toBe('0');
        expect((tarjetas[0].querySelector('[data-testid="chip-facturacion-movil"]')?.textContent ?? '').trim()).toBe('Facturada parcial');
        expect((tarjetas[1].querySelector('[data-testid="chip-facturacion-movil"]')?.textContent ?? '').trim()).toBe('Facturada de más');
    });

    it('El_historial_expandido_abarca_17_columnas_cuando_hay_permiso_de_autorizar', async () => {
        const base = ordenConFacturacion();
        const fixture = await montar({ ...base, permisos: { ...base.permisos, autorizar: true } });
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="toggle-historial-11"]')!.click();
        fixture.detectChanges();

        const celdaHistorial = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="historial-partida-11"]')!.closest('td')!;
        expect(celdaHistorial.closest('table')!.querySelectorAll('thead th').length).toBe(17);
        expect(Number(celdaHistorial.getAttribute('colspan'))).toBe(17);
    });

    it('Los_chips_de_facturacion_del_celular_llevan_el_color_de_su_estatus', async () => {
        const fixture = await montar(ordenConFacturacion());
        const chips = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="chip-facturacion-movil"]'));

        expect(chips.length).toBe(2);
        expect(chips[0].className).toContain('bg-amber-100');
        expect(chips[1].className).toContain('bg-red-100');
    });

    it('El_historial_expandido_ocupa_todas_las_columnas_con_las_nuevas', async () => {
        const fixture = await montar(ordenConFacturacion());
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="toggle-historial-11"]')!.click();
        fixture.detectChanges();

        const celdaHistorial = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="historial-partida-11"]')!.closest('td')!;
        const columnas = celdaHistorial.closest('table')!.querySelectorAll('thead th').length;
        expect(Number(celdaHistorial.getAttribute('colspan'))).toBe(columnas);
    });

    for (const puede of [true, false]) {
        it(`El_boton_Equivalencias_abre_el_dialogo_y_${puede ? 'permite' : 'no_permite'}_borrar`, async () => {
            const base = ordenDetalleContrato();
            const fixture = await montar(ordenDetalleContrato({ permisos: { ...base.permisos, facturasRegistrar: puede } }));
            (fixture.nativeElement.querySelector('[data-testid="tab-orden-facturas"]') as HTMLButtonElement).click();
            fixture.detectChanges();
            const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
                afterClosed: () => of(undefined)
            } as MatDialogRef<unknown, unknown>);

            (fixture.nativeElement.querySelector('[data-testid="btn-equivalencias"]') as HTMLButtonElement).click();

            expect(abrir).toHaveBeenCalledTimes(1);
            expect(abrir.calls.mostRecent().args[0]).toBe(EquivalenciasDialogComponent);
            expect(abrir.calls.mostRecent().args[1]?.data).toEqual({ puedeBorrar: puede });
        });
    }

    it('Cargar_factura_con_exito_recarga_la_OC_y_muestra_el_aviso', async () => {
        const base = ordenDetalleContrato();
        const orden = ordenDetalleContrato({
            permisos: { ...base.permisos, facturasRegistrar: true }
        });
        const fixture = await montar(orden);
        servicio.obtenerOrden.calls.reset();

        const tabFacturas = fixture.nativeElement.querySelector('[data-testid="tab-orden-facturas"]') as HTMLButtonElement;
        tabFacturas.click();
        fixture.detectChanges();

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ recargar: true, mensaje: 'Factura cargada correctamente.' })
        } as MatDialogRef<unknown, unknown>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-cargar-factura"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledWith(1234);
        expect(texto(fixture)).toContain('Factura cargada correctamente.');
    });
});
