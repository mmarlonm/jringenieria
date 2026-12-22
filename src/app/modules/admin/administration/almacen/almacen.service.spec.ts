import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'environments/environment';
import { AlmacenService } from './almacen.service';
import {
    Almacen,
    AlmacenPermisos,
    OrdenDetalle,
    OrdenResumen,
    PaginaAlmacen,
    RecepcionDetalle,
    RegistrarRecepcionRequest,
    ResultadoCompromiso,
    ResultadoRechazarLinea,
    ResultadoRegistrarRecepcion,
    ResultadoSincronizacion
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
        catalogo: false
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
            estatus: 'Parcial'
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
            estatus: 'Completa'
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
    devoluciones: []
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
});
