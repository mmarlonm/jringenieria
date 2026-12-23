// JSON de ejemplo tomado del contrato del API de Almacén (Fase 1 v1.4 y Fase 2a v1.0). Solo lo usan las pruebas.
import { Devolucion, FacturaDetalle, FacturaPropuesta, FacturaResumen, OrdenDetalle } from './almacen.types';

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
        facturas: [],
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

/** Resumen de factura del contrato Fase 2a §4. */
export function facturaResumenFixture(parcial: Partial<FacturaResumen> = {}): FacturaResumen {
    return {
        idFactura: 31,
        uuid: '11111111-2222-3333-4444-555555555555',
        serie: 'A',
        folio: '1042',
        tipo: 'Factura',
        fechaCfdi: '2026-12-20',
        moneda: 'MXN',
        total: 3601.8,
        emisorRfc: 'AAA010101AAA',
        emisorNombre: 'Proveedor Ficticio SA de CV',
        estatus: 'PendienteRevision',
        tieneDiferencias: true,
        diferenciasPendientes: true,
        ordenes: [{ idSolicitud: 1234, folioOC: 'OC-1234' }],
        cargadaEnUtc: '2026-12-22T17:10:00Z',
        ...parcial
    };
}

/** JSON exacto de GET facturas/{id} del contrato Fase 2a §4. */
export function facturaDetalleFixture(parcial: Partial<FacturaDetalle> = {}): FacturaDetalle {
    return {
        idFactura: 31,
        uuid: '11111111-2222-3333-4444-555555555555',
        serie: 'A',
        folio: '1042',
        tipo: 'Factura',
        tipoComprobante: 'I',
        fechaCfdi: '2026-12-20',
        moneda: 'MXN',
        tipoCambio: null,
        subtotal: 3105,
        descuento: 0,
        impuestosTrasladados: 496.8,
        total: 3601.8,
        emisorRfc: 'AAA010101AAA',
        emisorNombre: 'Proveedor Ficticio SA de CV',
        receptorRfc: 'BBB010101BBB',
        receptorNombre: 'Empresa Ficticia SA de CV',
        estatus: 'PendienteRevision',
        anuladaMotivo: null,
        anuladaPorNombre: null,
        anuladaEnUtc: null,
        cargadaPorUsuarioId: 10,
        cargadaPorNombre: 'Usuario Ficticio',
        cargadaEnUtc: '2026-12-22T17:10:00Z',
        tieneXml: true,
        tienePdf: true,
        cfdiRelacionados: [],
        conceptos: [
            {
                idConcepto: 201,
                indice: 1,
                claveProdServ: '39121700',
                noIdentificacion: 'INT-0001',
                descripcion: 'Interruptor termomagnético 3P 63A',
                claveUnidad: 'H87',
                unidad: 'Pieza',
                cantidad: 10,
                valorUnitario: 250.5,
                importe: 2505,
                descuento: 0,
                cantidadLigada: 10,
                cantidadDisponible: 0
            },
            {
                idConcepto: 202,
                indice: 2,
                claveProdServ: '26121600',
                noIdentificacion: 'CAB-0007',
                descripcion: 'Cable THW 12 AWG rojo (rollo 100 m)',
                claveUnidad: 'XRO',
                unidad: 'Rollo',
                cantidad: 1,
                valorUnitario: 600,
                importe: 600,
                descuento: 0,
                cantidadLigada: 1,
                cantidadDisponible: 0
            }
        ],
        ordenes: [
            {
                idSolicitud: 1234,
                folioOC: 'OC-1234',
                importeAplicado: null,
                diferencias: ['Rfc', 'Precio'],
                diferenciasAceptadas: false,
                aceptadaPorNombre: null,
                aceptadaEnUtc: null,
                aceptadaMotivo: null,
                ligas: [
                    {
                        idLiga: 401,
                        idConcepto: 201,
                        idOcPartida: 11,
                        numeroPartida: 1,
                        codigoProducto: 'INT-0001',
                        cantidad: 10,
                        precioNetoXml: 250.5,
                        precioOc: 250.5,
                        diferencias: []
                    },
                    {
                        idLiga: 402,
                        idConcepto: 202,
                        idOcPartida: 12,
                        numeroPartida: 2,
                        codigoProducto: 'CAB-0007',
                        cantidad: 1,
                        precioNetoXml: 600,
                        precioOc: 1800,
                        diferencias: ['Precio']
                    }
                ]
            }
        ],
        ...parcial
    };
}

/** JSON exacto de POST ordenes/{id}/facturas/propuesta del contrato Fase 2a §5. */
export function facturaPropuestaFixture(parcial: Partial<FacturaPropuesta> = {}): FacturaPropuesta {
    return {
        cfdi: {
            uuid: '11111111-2222-3333-4444-555555555555',
            serie: 'A',
            folio: '1042',
            fechaCfdi: '2026-12-20',
            tipoComprobante: 'I',
            moneda: 'MXN',
            tipoCambio: null,
            subtotal: 3105,
            descuento: 0,
            impuestosTrasladados: 496.8,
            total: 3601.8,
            emisorRfc: 'AAA010101AAA',
            emisorNombre: 'Proveedor Ficticio SA de CV',
            receptorRfc: 'BBB010101BBB',
            receptorNombre: 'Empresa Ficticia SA de CV',
            cfdiRelacionados: [],
            conceptos: [
                {
                    indice: 1,
                    claveProdServ: '39121700',
                    noIdentificacion: 'INT-0001',
                    descripcion: 'Interruptor termomagnético 3P 63A',
                    claveUnidad: 'H87',
                    unidad: 'Pieza',
                    cantidad: 10,
                    valorUnitario: 250.5,
                    importe: 2505,
                    descuento: 0
                },
                {
                    indice: 2,
                    claveProdServ: '26121600',
                    noIdentificacion: 'CAB-0007',
                    descripcion: 'Cable THW 12 AWG rojo (rollo 100 m)',
                    claveUnidad: 'XRO',
                    unidad: 'Rollo',
                    cantidad: 1,
                    valorUnitario: 600,
                    importe: 600,
                    descuento: 0
                }
            ]
        },
        tipoPropuesto: 'Factura',
        sugerencias: [
            { indiceConcepto: 1, idOcPartida: 11, motivo: 'MismoCodigo' }
        ],
        duplicada: null,
        ...parcial
    };
}
