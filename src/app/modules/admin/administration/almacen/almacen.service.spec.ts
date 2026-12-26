import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'environments/environment';
import { facturaDetalleFixture, facturaPropuestaFixture, facturaResumenFixture } from './almacen.fixtures';
import { AlmacenService } from './almacen.service';
import { mensajeErrorAlmacen } from './almacen.utils';
import {
    AlertasAlmacen,
    Almacen,
    AlmacenPermisos,
    ArchivoEvidencia,
    CrearFacturaDatos,
    Devolucion,
    EquivalenciaCodigo,
    FacturaDetalle,
    FacturaPropuesta,
    FacturaResumen,
    ImportacionOcResultado,
    LigarFacturaRequest,
    OrdenDetalle,
    OrdenResumen,
    PaginaAlmacen,
    PendienteReflejar,
    RecepcionDetalle,
    RegistrarDevolucionRequest,
    RegistrarRecepcionRequest,
    ResultadoBackOrders,
    ResultadoCompromiso,
    ResultadoRechazarLinea,
    ResultadoRegistrarRecepcion,
    ResultadoSincronizacion,
    VerificacionContpaq
} from './almacen.types';

const API = `${environment.apiUrl}/Almacen`;

const ORDEN_DETALLE_CONTRATO: OrdenDetalle = {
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
        facturasRegistrar: true,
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
    facturas: []
};

describe('AlmacenService', () => {
    let service: AlmacenService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });
        service = TestBed.inject(AlmacenService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('listarOrdenes_arma_los_parametros_y_omite_los_vacios', () => {
        const respuesta: PaginaAlmacen<OrdenResumen> = {
            total: 1,
            pagina: 2,
            tam: 25,
            items: [ORDEN_DETALLE_CONTRATO]
        };

        let recibido: PaginaAlmacen<OrdenResumen> | undefined;
        service.listarOrdenes({
            texto: '  OC-1234  ',
            proveedor: '   ',
            sucursal: null,
            estatus: 'Parcial',
            sinCompromiso: false,
            sinFactura: true,
            pagina: 2,
            tam: 25
        }).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne((r) => r.url === `${API}/ordenes`);
        expect(req.request.method).toBe('GET');
        expect(req.request.params.keys()).toEqual(['texto', 'estatus', 'sinFactura', 'pagina', 'tam']);
        expect(req.request.params.get('texto')).toBe('OC-1234');
        expect(req.request.params.get('estatus')).toBe('Parcial');
        expect(req.request.params.get('sinFactura')).toBe('true');
        expect(req.request.params.get('pagina')).toBe('2');
        expect(req.request.params.get('tam')).toBe('25');

        req.flush(respuesta);
        expect(recibido).toEqual(respuesta);
    });

    it('obtenerOrden_pide_GET_ordenes_id', () => {
        let recibido: OrdenDetalle | undefined;
        service.obtenerOrden(1234).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/1234`);
        expect(req.request.method).toBe('GET');
        req.flush(ORDEN_DETALLE_CONTRATO);

        expect(recibido).toEqual(ORDEN_DETALLE_CONTRATO);
    });

    it('sincronizarPartidas_hace_POST_sin_cuerpo', () => {
        const respuesta: ResultadoSincronizacion = {
            creadas: 2,
            actualizadas: 0,
            retiradas: 0,
            advertencias: [],
            orden: ORDEN_DETALLE_CONTRATO
        };

        let recibido: ResultadoSincronizacion | undefined;
        service.sincronizarPartidas(1234).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/1234/sincronizar-partidas`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toBeNull();
        req.flush(respuesta);

        expect(recibido).toEqual(respuesta);
    });

    it('importarOcContpaqi_hace_POST_con_los_dias_en_el_cuerpo', () => {
        const respuesta: ImportacionOcResultado = { nuevas: 3, yaExistian: 1, sinSucursal: 0, depuradas: 0, errores: [] };

        let recibido: ImportacionOcResultado | undefined;
        service.importarOcContpaqi(30).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/importar-contpaqi`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ dias: 30 });
        req.flush(respuesta);

        expect(recibido).toEqual(respuesta);
    });

    it('importarOcContpaqi_sin_dias_manda_null_para_que_el_API_use_90', () => {
        service.importarOcContpaqi(null).subscribe();

        const req = httpMock.expectOne(`${API}/ordenes/importar-contpaqi`);
        expect(req.request.body).toEqual({ dias: null });
        req.flush({ nuevas: 0, yaExistian: 0, sinSucursal: 0, depuradas: 0, errores: [] });
    });

    it('fijarCompromiso_envia_fecha_e_ids_o_null', () => {
        const respuesta: ResultadoCompromiso = { omitidas: [12], orden: ORDEN_DETALLE_CONTRATO };

        let recibido1: ResultadoCompromiso | undefined;
        service.fijarCompromiso(1234, {
            fecha: '2026-12-28',
            idsOcPartida: [11, 12],
            observacion: 'Entrega pactada'
        }).subscribe((res) => (recibido1 = res));

        const req1 = httpMock.expectOne(`${API}/ordenes/1234/compromiso`);
        expect(req1.request.method).toBe('PUT');
        expect(req1.request.body).toEqual({
            fecha: '2026-12-28',
            idsOcPartida: [11, 12],
            observacion: 'Entrega pactada'
        });
        req1.flush(respuesta);
        expect(recibido1).toEqual(respuesta);

        let recibido2: ResultadoCompromiso | undefined;
        service.fijarCompromiso(1234, {
            fecha: null,
            idsOcPartida: null
        }).subscribe((res) => (recibido2 = res));

        const req2 = httpMock.expectOne(`${API}/ordenes/1234/compromiso`);
        expect(req2.request.method).toBe('PUT');
        expect(req2.request.body).toEqual({ fecha: null, idsOcPartida: null });
        req2.flush({ omitidas: [], orden: ORDEN_DETALLE_CONTRATO });
        expect(recibido2?.omitidas).toEqual([]);
    });

    it('cerrarSaldo_hace_POST_con_motivo', () => {
        let recibido: OrdenDetalle | undefined;
        service.cerrarSaldo(1234, 11, 'Proveedor descontinuó el resto').subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/1234/partidas/11/cerrar-saldo`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ motivo: 'Proveedor descontinuó el resto' });
        req.flush(ORDEN_DETALLE_CONTRATO);

        expect(recibido).toEqual(ORDEN_DETALLE_CONTRATO);
    });

    it('reabrirSaldo_hace_DELETE', () => {
        let recibido: OrdenDetalle | undefined;
        service.reabrirSaldo(1234, 11).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/1234/partidas/11/cerrar-saldo`);
        expect(req.request.method).toBe('DELETE');
        req.flush(ORDEN_DETALLE_CONTRATO);

        expect(recibido).toEqual(ORDEN_DETALLE_CONTRATO);
    });

    it('registrarRecepcion_envia_el_cuerpo_del_contrato', () => {
        const cuerpo: RegistrarRecepcionRequest = {
            idAlmacen: 3,
            fechaRecepcionUtc: '2026-12-22T16:30:00Z',
            facturaReferencia: 'FAC-900',
            observaciones: 'Embarque completo',
            partidas: [
                {
                    idOcPartida: 11,
                    cantidadRecibida: 6,
                    estadoFisico: 'Bueno',
                    observaciones: null
                }
            ]
        };
        const respuesta: ResultadoRegistrarRecepcion = {
            idRecepcion: 55,
            idsLineasConExceso: [],
            estatusEntrega: 'Parcial',
            orden: ORDEN_DETALLE_CONTRATO
        };

        let recibido: ResultadoRegistrarRecepcion | undefined;
        service.registrarRecepcion(1234, cuerpo).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/ordenes/1234/recepciones`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(cuerpo);
        req.flush(respuesta);

        expect(recibido).toEqual(respuesta);
    });

    it('obtenerRecepcion_pide_GET_recepciones_id', () => {
        const esperada: RecepcionDetalle = ORDEN_DETALLE_CONTRATO.recepciones[0];
        let recibido: RecepcionDetalle | undefined;
        service.obtenerRecepcion(55).subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/recepciones/55`);
        expect(req.request.method).toBe('GET');
        req.flush(esperada);

        expect(recibido).toEqual(esperada);
    });

    it('anularRecepcion_envia_el_motivo', () => {
        let recibido: OrdenDetalle | undefined;
        service.anularRecepcion(55, 'Error de captura en cantidades').subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/recepciones/55/anular`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ motivo: 'Error de captura en cantidades' });
        req.flush(ORDEN_DETALLE_CONTRATO);

        expect(recibido).toEqual(ORDEN_DETALLE_CONTRATO);
    });

    it('autorizarLinea_y_rechazarLinea_usan_las_rutas_del_contrato', () => {
        let autorizada: OrdenDetalle | undefined;
        service.autorizarLinea(101, 'Aprobado por gerencia').subscribe((res) => (autorizada = res));

        const reqAut1 = httpMock.expectOne(`${API}/recepciones/partidas/101/autorizar`);
        expect(reqAut1.request.method).toBe('POST');
        expect(reqAut1.request.body).toEqual({ comentario: 'Aprobado por gerencia' });
        reqAut1.flush(ORDEN_DETALLE_CONTRATO);
        expect(autorizada).toEqual(ORDEN_DETALLE_CONTRATO);

        service.autorizarLinea(101).subscribe();
        const reqAut2 = httpMock.expectOne(`${API}/recepciones/partidas/101/autorizar`);
        expect(reqAut2.request.method).toBe('POST');
        expect(reqAut2.request.body).toEqual({});
        reqAut2.flush(ORDEN_DETALLE_CONTRATO);

        const respuestaRechazo: ResultadoRechazarLinea = {
            idDevolucion: 77,
            orden: ORDEN_DETALLE_CONTRATO
        };
        let rechazada: ResultadoRechazarLinea | undefined;
        service.rechazarLinea(101, 'Excedente no solicitado').subscribe((res) => (rechazada = res));

        const reqRec = httpMock.expectOne(`${API}/recepciones/partidas/101/rechazar`);
        expect(reqRec.request.method).toBe('POST');
        expect(reqRec.request.body).toEqual({ motivo: 'Excedente no solicitado' });
        reqRec.flush(respuestaRechazo);
        expect(rechazada).toEqual(respuestaRechazo);
    });

    it('misPermisos_pide_GET_mis_permisos', () => {
        const permisos: AlmacenPermisos = ORDEN_DETALLE_CONTRATO.permisos;
        let recibido: AlmacenPermisos | undefined;
        service.misPermisos().subscribe((res) => (recibido = res));

        const req = httpMock.expectOne(`${API}/mis-permisos`);
        expect(req.request.method).toBe('GET');
        req.flush(permisos);

        expect(recibido).toEqual(permisos);
    });

    it('catalogoAlmacenes_envia_soloActivos', () => {
        const almacenes: Almacen[] = [
            { idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: null, activo: true }
        ];

        let recibidoActivos: Almacen[] | undefined;
        service.catalogoAlmacenes(true).subscribe((res) => (recibidoActivos = res));
        const req1 = httpMock.expectOne((r) => r.url === `${API}/catalogo`);
        expect(req1.request.method).toBe('GET');
        expect(req1.request.params.get('soloActivos')).toBe('true');
        req1.flush(almacenes);
        expect(recibidoActivos).toEqual(almacenes);

        service.catalogoAlmacenes(false).subscribe();
        const req2 = httpMock.expectOne((r) => r.url === `${API}/catalogo`);
        expect(req2.request.method).toBe('GET');
        expect(req2.request.params.get('soloActivos')).toBe('false');
        req2.flush(almacenes);
    });

    describe('sucursalesAlmacen (filtros de sucursal con la información completa)', () => {
        const ALMACENES: Almacen[] = [
            { idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: 'Puebla', activo: true },
            { idAlmacen: 2, codigoContpaq: 2, nombre: 'Santa Julia', sucursal: null, activo: true }
        ];

        it('junta_las_del_catalogo_con_las_de_todas_las_OC_aunque_no_esten_en_la_pagina_actual', () => {
            let recibido: string[] | undefined;
            service.sucursalesAlmacen().subscribe((res) => (recibido = res));

            const catalogo = httpMock.expectOne((r) => r.url === `${API}/catalogo`);
            expect(catalogo.request.params.get('soloActivos')).toBe('true');
            catalogo.flush(ALMACENES);
            const ordenes = httpMock.expectOne(`${API}/ordenes/sucursales`);
            expect(ordenes.request.method).toBe('GET');
            ordenes.flush(['Hidalgo', 'Querétaro']);

            expect(recibido).toEqual(['Puebla', 'Hidalgo', 'Querétaro']);
        });

        it('si_falla_el_catalogo_sigue_con_las_de_las_OC', () => {
            let recibido: string[] | undefined;
            service.sucursalesAlmacen().subscribe((res) => (recibido = res));

            httpMock.expectOne((r) => r.url === `${API}/catalogo`).flush('x', { status: 500, statusText: 'Error' });
            httpMock.expectOne(`${API}/ordenes/sucursales`).flush(['Querétaro']);

            expect(recibido).toEqual(['Querétaro']);
        });

        it('con_un_API_viejo_sin_la_ruta_sigue_con_las_del_catalogo', () => {
            let recibido: string[] | undefined;
            service.sucursalesAlmacen().subscribe((res) => (recibido = res));

            httpMock.expectOne((r) => r.url === `${API}/catalogo`).flush(ALMACENES);
            httpMock.expectOne(`${API}/ordenes/sucursales`).flush('no existe', { status: 404, statusText: 'Not Found' });

            expect(recibido).toEqual(['Puebla']);
        });

        it('si_fallan_las_dos_entrega_una_lista_vacia_y_no_error', () => {
            let recibido: string[] | undefined;
            let fallo = false;
            service.sucursalesAlmacen().subscribe({ next: (res) => (recibido = res), error: () => (fallo = true) });

            httpMock.expectOne((r) => r.url === `${API}/catalogo`).flush('x', { status: 500, statusText: 'Error' });
            httpMock.expectOne(`${API}/ordenes/sucursales`).flush('x', { status: 500, statusText: 'Error' });

            expect(fallo).toBeFalse();
            expect(recibido).toEqual([]);
        });
    });

    describe('devoluciones (contrato §6)', () => {
        const DEVOLUCION: Devolucion = {
            idDevolucion: 7,
            idSolicitud: 1234,
            folioOC: 'OC-1234',
            proveedor: 'Proveedor Ficticio SA de CV',
            idOcPartida: 11,
            numeroPartida: 1,
            codigoProducto: 'INT-0001',
            descripcionProducto: 'Interruptor termomagnético 3P 63A',
            idRecepcionPartida: 101,
            cantidad: 2,
            motivo: 'Danado',
            descripcion: 'Llegaron con la carcasa rota',
            estatus: 'Abierta',
            resolucion: null,
            registradaPorUsuarioId: 10,
            registradaPorNombre: 'Usuario Ficticio',
            fechaRegistroUtc: '2026-12-22T16:30:00Z',
            fechaCierreUtc: null,
            comentarioCierre: null
        };

        it('listarDevoluciones_envia_solo_los_filtros_con_valor', () => {
            const pagina: PaginaAlmacen<Devolucion> = { total: 1, pagina: 1, tam: 25, items: [DEVOLUCION] };
            let recibido: PaginaAlmacen<Devolucion> | undefined;
            service
                .listarDevoluciones({ estatus: 'Abierta', idSolicitud: 1234, proveedor: '  Ficticio ', pagina: 2, tam: 10 })
                .subscribe((res) => (recibido = res));

            const req = httpMock.expectOne((r) => r.url === `${API}/devoluciones`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.get('estatus')).toBe('Abierta');
            expect(req.request.params.get('idSolicitud')).toBe('1234');
            expect(req.request.params.get('proveedor')).toBe('Ficticio');
            expect(req.request.params.get('pagina')).toBe('2');
            expect(req.request.params.get('tam')).toBe('10');
            req.flush(pagina);
            expect(recibido).toEqual(pagina);

            service.listarDevoluciones({ estatus: '', proveedor: '   ', idSolicitud: null }).subscribe();
            const vacia = httpMock.expectOne((r) => r.url === `${API}/devoluciones`);
            expect(vacia.request.params.keys().length).toBe(0);
            vacia.flush({ total: 0, pagina: 1, tam: 25, items: [] });
        });

        it('obtenerDevolucion_pide_GET_devoluciones_id', () => {
            let recibido: Devolucion | undefined;
            service.obtenerDevolucion(7).subscribe((res) => (recibido = res));
            const req = httpMock.expectOne(`${API}/devoluciones/7`);
            expect(req.request.method).toBe('GET');
            req.flush(DEVOLUCION);
            expect(recibido).toEqual(DEVOLUCION);
        });

        it('registrarDevolucion_hace_POST_con_el_cuerpo_del_contrato', () => {
            const cuerpo: RegistrarDevolucionRequest = {
                idSolicitud: 1234,
                idOcPartida: 11,
                idRecepcionPartida: 101,
                cantidad: 2,
                motivo: 'Danado',
                descripcion: 'Llegaron con la carcasa rota'
            };
            let recibido: Devolucion | undefined;
            service.registrarDevolucion(cuerpo).subscribe((res) => (recibido = res));
            const req = httpMock.expectOne(`${API}/devoluciones`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual(cuerpo);
            req.flush(DEVOLUCION, { status: 201, statusText: 'Created' });
            expect(recibido).toEqual(DEVOLUCION);
        });

        it('cambiarEstatusDevolucion_hace_PUT_estatus_con_resolucion_y_comentario', () => {
            let recibido: Devolucion | undefined;
            service
                .cambiarEstatusDevolucion(7, { estatus: 'Resuelta', resolucion: 'NotaCredito', comentario: 'Folio NC-55' })
                .subscribe((res) => (recibido = res));
            const req = httpMock.expectOne(`${API}/devoluciones/7/estatus`);
            expect(req.request.method).toBe('PUT');
            expect(req.request.body).toEqual({ estatus: 'Resuelta', resolucion: 'NotaCredito', comentario: 'Folio NC-55' });
            req.flush({ ...DEVOLUCION, estatus: 'Resuelta', resolucion: 'NotaCredito' });
            expect(recibido?.estatus).toBe('Resuelta');
        });
    });

    describe('reflejado en CONTPAQi (contrato §5 y §7)', () => {
        const PENDIENTE: PendienteReflejar = {
            idRecepcion: 55,
            idSolicitud: 1234,
            folioOC: 'OC-1234',
            proveedor: 'Proveedor Ficticio SA de CV',
            sucursal: 'Querétaro',
            razonSocial: 'Empresa Ficticia SA de CV',
            fechaRecepcionUtc: '2026-12-22T16:30:00Z',
            recibioNombre: 'Usuario Ficticio',
            diasPendiente: 4,
            sinFactura: true
        };

        it('listarPendientesReflejar_envia_sucursal_desde_y_hasta_solo_si_tienen_valor', () => {
            let recibido: PendienteReflejar[] | undefined;
            service
                .listarPendientesReflejar({ sucursal: ' Querétaro ', desde: '2026-12-01', hasta: '2026-12-31' })
                .subscribe((res) => (recibido = res));

            const req = httpMock.expectOne((r) => r.url === `${API}/pendientes-reflejar`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.get('sucursal')).toBe('Querétaro');
            expect(req.request.params.get('desde')).toBe('2026-12-01');
            expect(req.request.params.get('hasta')).toBe('2026-12-31');
            req.flush([PENDIENTE]);
            expect(recibido).toEqual([PENDIENTE]);

            service.listarPendientesReflejar({ sucursal: '', desde: null }).subscribe();
            const vacia = httpMock.expectOne((r) => r.url === `${API}/pendientes-reflejar`);
            expect(vacia.request.params.keys().length).toBe(0);
            vacia.flush([]);
        });

        it('marcarReflejado_hace_POST_con_el_folio_o_con_cuerpo_vacio', () => {
            service.marcarReflejado(55, 'COM-12345').subscribe();
            const conFolio = httpMock.expectOne(`${API}/recepciones/55/reflejado`);
            expect(conFolio.request.method).toBe('POST');
            expect(conFolio.request.body).toEqual({ folioContpaq: 'COM-12345' });
            conFolio.flush(ORDEN_DETALLE_CONTRATO.recepciones[0]);

            service.marcarReflejado(55).subscribe();
            const sinFolio = httpMock.expectOne(`${API}/recepciones/55/reflejado`);
            expect(sinFolio.request.body).toEqual({});
            sinFolio.flush(ORDEN_DETALLE_CONTRATO.recepciones[0]);
        });

        it('desmarcarReflejado_hace_DELETE', () => {
            let recibida: RecepcionDetalle | undefined;
            service.desmarcarReflejado(55).subscribe((res) => (recibida = res));
            const req = httpMock.expectOne(`${API}/recepciones/55/reflejado`);
            expect(req.request.method).toBe('DELETE');
            req.flush(ORDEN_DETALLE_CONTRATO.recepciones[0]);
            expect(recibida?.idRecepcion).toBe(55);
        });
    });

    describe('evidencia de recepciones (G3)', () => {
        it('listarArchivos_hace_GET_de_la_carpeta_de_la_recepcion', () => {
            let recibidos: ArchivoEvidencia[] = [];
            service.listarArchivos(55).subscribe((res) => (recibidos = res));
            const req = httpMock.expectOne(`${API}/recepciones/55/archivos`);
            expect(req.request.method).toBe('GET');
            req.flush([{ nombre: 'remision.pdf', tamanoBytes: 2048, fechaUtc: '2026-12-22T16:30:00Z' }]);
            expect(recibidos[0].nombre).toBe('remision.pdf');
        });

        it('subirArchivo_manda_multipart_con_el_campo_archivo', () => {
            const archivo = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
            let nombre = '';
            service.subirArchivo(55, archivo).subscribe((res) => (nombre = res.nombre));
            const req = httpMock.expectOne(`${API}/recepciones/55/archivos`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body instanceof FormData).toBeTrue();
            const enviado = (req.request.body as FormData).get('archivo') as File;
            expect(enviado.name).toBe('foto.jpg');
            expect(enviado.size).toBe(1);
            expect(enviado.type).toBe('image/jpeg');
            req.flush({ nombre: 'foto.jpg' });
            expect(nombre).toBe('foto.jpg');
        });

        it('descargarArchivo_pide_un_blob_y_codifica_el_nombre', () => {
            let blob: Blob | undefined;
            service.descargarArchivo(55, 'remisión #2 (2).pdf').subscribe((res) => (blob = res));
            const req = httpMock.expectOne(`${API}/recepciones/55/archivos/${encodeURIComponent('remisión #2 (2).pdf')}`);
            expect(req.request.method).toBe('GET');
            expect(req.request.responseType).toBe('blob');
            req.flush(new Blob(['pdf']));
            expect(blob?.size).toBe(3);
        });

        it('descargarArchivo_un_error_con_cuerpo_Blob_llega_como_objeto_con_el_mensaje_del_API', (done) => {
            service.descargarArchivo(55, 'remision.pdf').subscribe({
                next: () => done.fail('debía fallar'),
                error: (err: HttpErrorResponse) => {
                    expect(err.status).toBe(404);
                    expect(err.error).toEqual({ mensaje: 'El archivo no se encontró.' });
                    expect(mensajeErrorAlmacen(err, 'genérico')).toBe('El archivo no se encontró.');
                    done();
                }
            });
            httpMock
                .expectOne(`${API}/recepciones/55/archivos/remision.pdf`)
                .flush(new Blob([JSON.stringify({ mensaje: 'El archivo no se encontró.' })], { type: 'application/json' }), {
                    status: 404,
                    statusText: 'Not Found'
                });
        });

        it('descargarArchivo_un_error_con_Blob_que_no_es_JSON_conserva_el_estado_y_cae_al_texto_generico', (done) => {
            service.descargarArchivo(55, 'remision.pdf').subscribe({
                next: () => done.fail('debía fallar'),
                error: (err: HttpErrorResponse) => {
                    expect(err.status).toBe(500);
                    expect(mensajeErrorAlmacen(err, 'genérico')).toBe('genérico');
                    done();
                }
            });
            httpMock
                .expectOne(`${API}/recepciones/55/archivos/remision.pdf`)
                .flush(new Blob(['<html>Error</html>'], { type: 'text/html' }), { status: 500, statusText: 'Server Error' });
        });

        it('eliminarArchivo_hace_DELETE_con_el_nombre_codificado', () => {
            service.eliminarArchivo(55, 'foto 1.jpg').subscribe();
            const req = httpMock.expectOne(`${API}/recepciones/55/archivos/${encodeURIComponent('foto 1.jpg')}`);
            expect(req.request.method).toBe('DELETE');
            req.flush(null, { status: 204, statusText: 'No Content' });
        });
    });

    describe('back orders (G4)', () => {
        it('listarBackOrders_manda_los_filtros_y_omite_vacios_y_la_bandera_en_false', () => {
            let recibido: ResultadoBackOrders | undefined;
            service
                .listarBackOrders({
                    proveedor: ' Proveedor ',
                    sucursal: '',
                    producto: null,
                    compromisoDesde: '2026-12-01',
                    estatus: 'Vencida',
                    incluirCompletas: false
                })
                .subscribe((res) => (recibido = res));

            const req = httpMock.expectOne((r) => r.url === `${API}/back-orders`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.get('proveedor')).toBe('Proveedor');
            expect(req.request.params.get('compromisoDesde')).toBe('2026-12-01');
            expect(req.request.params.get('estatus')).toBe('Vencida');
            expect(req.request.params.has('sucursal')).toBeFalse();
            expect(req.request.params.has('producto')).toBeFalse();
            expect(req.request.params.has('incluirCompletas')).toBeFalse();
            req.flush({ total: 0, items: [] });
            expect(recibido?.total).toBe(0);
        });

        it('listarBackOrders_manda_incluirCompletas_cuando_es_true', () => {
            service.listarBackOrders({ incluirCompletas: true }).subscribe();
            const req = httpMock.expectOne((r) => r.url === `${API}/back-orders`);
            expect(req.request.params.get('incluirCompletas')).toBe('true');
            req.flush({ total: 0, items: [] });
        });
    });

    describe('catálogo de almacenes (G5)', () => {
        const ALMACEN: Almacen = { idAlmacen: 9, codigoContpaq: 12, nombre: 'Almacén Central', sucursal: null, activo: true };

        it('crearAlmacen_hace_POST_al_catalogo_con_el_cuerpo', () => {
            let creado: Almacen | undefined;
            service.crearAlmacen({ codigoContpaq: 12, nombre: 'Almacén Central', sucursal: null }).subscribe((res) => (creado = res));

            const req = httpMock.expectOne(`${API}/catalogo`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({ codigoContpaq: 12, nombre: 'Almacén Central', sucursal: null });
            req.flush(ALMACEN, { status: 201, statusText: 'Created' });
            expect(creado?.idAlmacen).toBe(9);
        });

        it('actualizarAlmacen_hace_PUT_al_almacen_con_el_estado', () => {
            service
                .actualizarAlmacen(9, { codigoContpaq: null, nombre: 'Almacén Central', sucursal: '', activo: false })
                .subscribe();

            const req = httpMock.expectOne(`${API}/catalogo/9`);
            expect(req.request.method).toBe('PUT');
            expect(req.request.body).toEqual({ codigoContpaq: null, nombre: 'Almacén Central', sucursal: '', activo: false });
            req.flush({ ...ALMACEN, activo: false });
        });

        it('catalogoAlmacenes_con_false_pide_tambien_los_inactivos', () => {
            service.catalogoAlmacenes(false).subscribe();
            const req = httpMock.expectOne((r) => r.url === `${API}/catalogo`);
            expect(req.request.params.get('soloActivos')).toBe('false');
            req.flush([]);
        });
    });

    describe('alertas (G6)', () => {
        it('obtenerAlertas_hace_GET_con_la_sucursal_solo_si_se_indica', () => {
            let recibido: AlertasAlmacen | undefined;
            service.obtenerAlertas('Querétaro').subscribe((res) => (recibido = res));
            const conSucursal = httpMock.expectOne((r) => r.url === `${API}/alertas`);
            expect(conSucursal.request.method).toBe('GET');
            expect(conSucursal.request.params.get('sucursal')).toBe('Querétaro');
            conSucursal.flush({
                vencidas: 1,
                sinFechaCompromiso: 2,
                excesosPorAutorizar: 3,
                sinFactura: 4,
                pendientesReflejar: 5,
                devolucionesAbiertas: 6,
                recibidoSinFacturar: 7,
                facturadoSinRecibir: 8,
                facturasPorRevisar: 9
            });
            expect(recibido?.devolucionesAbiertas).toBe(6);
            expect(recibido?.facturasPorRevisar).toBe(9);

            service.obtenerAlertas().subscribe();
            const sin = httpMock.expectOne((r) => r.url === `${API}/alertas`);
            expect(sin.request.params.has('sucursal')).toBeFalse();
            sin.flush({
                vencidas: 0,
                sinFechaCompromiso: 0,
                excesosPorAutorizar: 0,
                sinFactura: 0,
                pendientesReflejar: 0,
                devolucionesAbiertas: 0,
                recibidoSinFacturar: 0,
                facturadoSinRecibir: 0,
                facturasPorRevisar: 0
            });
        });
    });

    describe('facturas de proveedores (Fase 2a · F1)', () => {
        const RESUMEN = facturaResumenFixture();
        const DETALLE = facturaDetalleFixture();
        const PROPUESTA = facturaPropuestaFixture();

        it('facturasDeOrden_pide_GET_ordenes_id_facturas', () => {
            let recibidas: FacturaResumen[] | undefined;
            service.facturasDeOrden(1234).subscribe((res) => (recibidas = res));

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas`);
            expect(req.request.method).toBe('GET');
            req.flush([RESUMEN]);
            expect(recibidas).toEqual([RESUMEN]);
        });

        it('listarFacturas_arma_los_parametros_y_omite_los_vacios', () => {
            const pagina: PaginaAlmacen<FacturaResumen> = { total: 1, pagina: 2, tam: 10, items: [RESUMEN] };
            let recibido: PaginaAlmacen<FacturaResumen> | undefined;
            service
                .listarFacturas({
                    estatus: 'PendienteRevision',
                    texto: '  1042  ',
                    sucursal: ' Querétaro ',
                    pagina: 2,
                    tam: 10
                })
                .subscribe((res) => (recibido = res));

            const req = httpMock.expectOne((r) => r.url === `${API}/facturas`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.keys()).toEqual(['estatus', 'texto', 'sucursal', 'pagina', 'tam']);
            expect(req.request.params.get('estatus')).toBe('PendienteRevision');
            expect(req.request.params.get('texto')).toBe('1042');
            expect(req.request.params.get('sucursal')).toBe('Querétaro');
            expect(req.request.params.get('pagina')).toBe('2');
            expect(req.request.params.get('tam')).toBe('10');
            req.flush(pagina);
            expect(recibido).toEqual(pagina);

            service.listarFacturas({ estatus: '', texto: '   ', sucursal: null, pagina: null }).subscribe();
            const vacia = httpMock.expectOne((r) => r.url === `${API}/facturas`);
            expect(vacia.request.params.keys().length).toBe(0);
            vacia.flush({ total: 0, pagina: 1, tam: 25, items: [] });
        });

        it('obtenerFactura_pide_GET_facturas_id', () => {
            let recibido: FacturaDetalle | undefined;
            service.obtenerFactura(31).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/facturas/31`);
            expect(req.request.method).toBe('GET');
            req.flush(DETALLE);
            expect(recibido).toEqual(DETALLE);
        });

        it('propuestaFactura_envia_multipart_con_el_campo_xml', () => {
            const xml = new File(['<cfdi:Comprobante/>'], 'cfdi.xml', { type: 'application/xml' });
            let recibido: FacturaPropuesta | undefined;
            service.propuestaFactura(1234, xml).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas/propuesta`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body instanceof FormData).toBeTrue();
            expect(req.request.headers.has('Content-Type')).toBeFalse();
            const enviado = (req.request.body as FormData).get('xml') as File;
            expect(enviado.name).toBe('cfdi.xml');
            req.flush(PROPUESTA);
            expect(recibido).toEqual(PROPUESTA);
        });

        it('crearFactura_envia_xml_pdf_y_datos_como_texto_json', () => {
            const xml = new File(['<cfdi:Comprobante/>'], 'cfdi.xml', { type: 'application/xml' });
            const pdf = new File(['%PDF-1.4'], 'factura.pdf', { type: 'application/pdf' });
            const datos: CrearFacturaDatos = {
                tipo: 'Factura',
                ligas: [
                    { indiceConcepto: 1, idOcPartida: 11, cantidad: 10 },
                    { indiceConcepto: 2, idOcPartida: 12, cantidad: 1 }
                ],
                importeAplicado: null
            };
            let recibido: FacturaDetalle | undefined;
            service.crearFactura(1234, xml, pdf, datos).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body instanceof FormData).toBeTrue();
            expect(req.request.headers.has('Content-Type')).toBeFalse();
            const fd = req.request.body as FormData;
            expect((fd.get('xml') as File).name).toBe('cfdi.xml');
            expect((fd.get('pdf') as File).name).toBe('factura.pdf');
            expect(fd.get('datos')).toBe(JSON.stringify(datos));
            req.flush(DETALLE, { status: 201, statusText: 'Created' });
            expect(recibido).toEqual(DETALLE);
        });

        it('crearFactura_sin_pdf_no_agrega_el_campo', () => {
            const xml = new File(['<cfdi:Comprobante/>'], 'cfdi.xml', { type: 'application/xml' });
            const datos: CrearFacturaDatos = {
                tipo: 'Anticipo',
                ligas: [],
                importeAplicado: 1500
            };
            service.crearFactura(1234, xml, null, datos).subscribe();

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas`);
            expect(req.request.method).toBe('POST');
            const fd = req.request.body as FormData;
            expect(fd.has('xml')).toBeTrue();
            expect(fd.has('pdf')).toBeFalse();
            expect(fd.get('datos')).toBe(JSON.stringify(datos));
            req.flush(DETALLE, { status: 201, statusText: 'Created' });
        });

        it('ligarFactura_hace_POST_con_las_ligas_y_el_importe', () => {
            const cuerpo: LigarFacturaRequest = {
                ligas: [{ idConcepto: 201, idOcPartida: 11, cantidad: 4 }],
                importeAplicado: null
            };
            let recibido: FacturaDetalle | undefined;
            service.ligarFactura(1234, 31, cuerpo).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas/31/ligas`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual(cuerpo);
            req.flush(DETALLE);
            expect(recibido).toEqual(DETALLE);
        });

        it('desligarFactura_hace_DELETE', () => {
            let recibido: FacturaDetalle | undefined;
            service.desligarFactura(1234, 31).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/ordenes/1234/facturas/31/ligas`);
            expect(req.request.method).toBe('DELETE');
            req.flush(DETALLE);
            expect(recibido).toEqual(DETALLE);
        });

        it('aceptarDiferencias_envia_motivo_e_idSolicitud_o_null', () => {
            let recibido1: FacturaDetalle | undefined;
            service.aceptarDiferencias(31, 'Precio autorizado por compras', 1234).subscribe((res) => (recibido1 = res));

            const req1 = httpMock.expectOne(`${API}/facturas/31/aceptar-diferencias`);
            expect(req1.request.method).toBe('POST');
            expect(req1.request.body).toEqual({ motivo: 'Precio autorizado por compras', idSolicitud: 1234 });
            req1.flush(DETALLE);
            expect(recibido1).toEqual(DETALLE);

            service.aceptarDiferencias(31, 'Se aceptan todas las diferencias', null).subscribe();
            const req2 = httpMock.expectOne(`${API}/facturas/31/aceptar-diferencias`);
            expect(req2.request.method).toBe('POST');
            expect(req2.request.body).toEqual({ motivo: 'Se aceptan todas las diferencias', idSolicitud: null });
            req2.flush(DETALLE);
        });

        it('anularFactura_envia_el_motivo', () => {
            let recibido: FacturaDetalle | undefined;
            service.anularFactura(31, 'Factura cargada en orden equivocada').subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/facturas/31/anular`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({ motivo: 'Factura cargada en orden equivocada' });
            req.flush({ ...DETALLE, estatus: 'Anulada' });
            expect(recibido?.estatus).toBe('Anulada');
        });

        it('descargarFactura_pide_blob_del_xml_o_del_pdf', () => {
            let blobXml: Blob | undefined;
            service.descargarFactura(31, 'xml').subscribe((res) => (blobXml = res));
            const reqXml = httpMock.expectOne(`${API}/facturas/31/xml`);
            expect(reqXml.request.method).toBe('GET');
            expect(reqXml.request.responseType).toBe('blob');
            reqXml.flush(new Blob(['<cfdi/>'], { type: 'application/xml' }));
            expect(blobXml?.size).toBe(7);

            let blobPdf: Blob | undefined;
            service.descargarFactura(31, 'pdf').subscribe((res) => (blobPdf = res));
            const reqPdf = httpMock.expectOne(`${API}/facturas/31/pdf`);
            expect(reqPdf.request.method).toBe('GET');
            expect(reqPdf.request.responseType).toBe('blob');
            reqPdf.flush(new Blob(['%PDF'], { type: 'application/pdf' }));
            expect(blobPdf?.size).toBe(4);
        });

        it('descargarFactura_un_error_con_cuerpo_Blob_llega_como_objeto_con_el_mensaje_del_API', (done) => {
            service.descargarFactura(31, 'pdf').subscribe({
                next: () => done.fail('debía fallar'),
                error: (err: HttpErrorResponse) => {
                    expect(err.status).toBe(404);
                    expect(err.error).toEqual({ mensaje: 'La factura no tiene PDF.' });
                    expect(mensajeErrorAlmacen(err, 'genérico')).toBe('La factura no tiene PDF.');
                    done();
                }
            });
            httpMock
                .expectOne(`${API}/facturas/31/pdf`)
                .flush(new Blob([JSON.stringify({ mensaje: 'La factura no tiene PDF.' })], { type: 'application/json' }), {
                    status: 404,
                    statusText: 'Not Found'
                });
        });

        it('verificarContpaq_pide_GET_contpaq', () => {
            const respuesta: VerificacionContpaq = {
                disponible: true,
                mensaje: null,
                ordenes: [
                    {
                        idSolicitud: 1234,
                        folioOC: 'OC-1234',
                        empresa: 'Fisica',
                        facturas: [
                            {
                                folioFiscalUuid: '11111111-2222-3333-4444-555555555555',
                                folioProveedor: '1042',
                                totalFactura: 3601.8,
                                saldoPendiente: 3601.8,
                                coincideUuid: true
                            }
                        ]
                    }
                ]
            };
            let recibido: VerificacionContpaq | undefined;
            service.verificarContpaq(31).subscribe((res) => (recibido = res));

            const req = httpMock.expectOne(`${API}/facturas/31/contpaq`);
            expect(req.request.method).toBe('GET');
            req.flush(respuesta);
            expect(recibido).toEqual(respuesta);
        });

        it('listarEquivalencias_arma_los_parametros', () => {
            const pagina: PaginaAlmacen<EquivalenciaCodigo> = {
                total: 1,
                pagina: 1,
                tam: 25,
                items: [
                    {
                        idEquivalencia: 5,
                        rfcEmisor: 'AAA010101AAA',
                        codigoProveedor: 'PROV-01',
                        codigoJr: 'INT-0001',
                        actualizadaEnUtc: '2026-12-22T17:10:00Z'
                    }
                ]
            };
            let recibido: PaginaAlmacen<EquivalenciaCodigo> | undefined;
            service
                .listarEquivalencias({ rfcEmisor: ' AAA010101AAA ', texto: ' PROV ', pagina: 1, tam: 25 })
                .subscribe((res) => (recibido = res));

            const req = httpMock.expectOne((r) => r.url === `${API}/equivalencias`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.get('rfcEmisor')).toBe('AAA010101AAA');
            expect(req.request.params.get('texto')).toBe('PROV');
            expect(req.request.params.get('pagina')).toBe('1');
            expect(req.request.params.get('tam')).toBe('25');
            req.flush(pagina);
            expect(recibido).toEqual(pagina);
        });

        it('borrarEquivalencia_hace_DELETE', () => {
            service.borrarEquivalencia(5).subscribe();
            const req = httpMock.expectOne(`${API}/equivalencias/5`);
            expect(req.request.method).toBe('DELETE');
            req.flush(null, { status: 204, statusText: 'No Content' });
        });

        it('back_orders_envia_el_filtro_facturacion', () => {
            service.listarBackOrders({ facturacion: 'RecibidoSinFacturar' }).subscribe();
            const req1 = httpMock.expectOne((r) => r.url === `${API}/back-orders`);
            expect(req1.request.method).toBe('GET');
            expect(req1.request.params.get('facturacion')).toBe('RecibidoSinFacturar');
            req1.flush({ total: 0, items: [] });

            service.listarBackOrders({ facturacion: '' }).subscribe();
            const req2 = httpMock.expectOne((r) => r.url === `${API}/back-orders`);
            expect(req2.request.params.has('facturacion')).toBeFalse();
            req2.flush({ total: 0, items: [] });
        });
    });
});
