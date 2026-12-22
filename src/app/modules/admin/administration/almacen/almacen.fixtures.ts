// JSON de ejemplo tomado del contrato del API de Almacén (v1.2, §4 y §6). Solo lo usan las pruebas.
import { Devolucion, OrdenDetalle } from './almacen.types';

/** Respuesta de GET ordenes/{id} del contrato §4 (OC con 2 partidas y 1 recepción). */
export function ordenDetalleFixture(parcial: Partial<OrdenDetalle> = {}): OrdenDetalle {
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
        devoluciones: [],
        ...parcial
    };
}

/** Un registro de GET devoluciones del contrato §6. */
export function devolucionFixture(parcial: Partial<Devolucion> = {}): Devolucion {
    return {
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
        comentarioCierre: null,
        ...parcial
    };
}
