// Contratos del módulo Almacén — Fase 1 (v1.2).
// Espejo de api/Almacen: JSON en camelCase, enums como cadenas y fechas de calendario yyyy-MM-dd.

export type EstatusEntrega = 'Pendiente' | 'Parcial' | 'Completa' | 'Vencida';
export type FiltroEstatusOrden = EstatusEntrega | 'SinAbrir';
export type EstadoFisico = 'Bueno' | 'Danado' | 'Incompleto';
export type EstatusLineaRecepcion = 'Aceptada' | 'PendienteAutorizacion' | 'Rechazada';
export type MotivoDevolucion = 'Danado' | 'NoCorresponde' | 'ExcedenteNoAutorizado' | 'Calidad' | 'Otro';
export type EstatusDevolucion = 'Abierta' | 'EnviadaProveedor' | 'Resuelta' | 'Cancelada';
export type ResolucionDevolucion = 'Reposicion' | 'NotaCredito' | 'SinCargo' | 'Otro';
export type Empresa = 'Fisica' | 'Moral';

export interface PaginaAlmacen<T> {
    total: number;
    pagina: number;
    tam: number;
    items: T[];
}

export interface ErrorApiAlmacen {
    mensaje: string;
    faltantes?: string[] | null;
}

export interface Almacen {
    idAlmacen: number;
    codigoContpaq: number | null;
    nombre: string;
    sucursal: string | null;
    activo: boolean;
}

export interface AlmacenRef {
    idAlmacen: number;
    nombre: string;
}

export interface AlmacenPermisos {
    registrar: boolean;
    autorizar: boolean;
    compromisos: boolean;
    devoluciones: boolean;
    reflejo: boolean;
    alertas: boolean;
    catalogo: boolean;
}

export interface FiltroOrdenes {
    texto?: string | null;
    proveedor?: string | null;
    sucursal?: string | null;
    estatus?: FiltroEstatusOrden | '' | null;
    sinCompromiso?: boolean | null;
    sinFactura?: boolean | null;
    pagina?: number | null;
    tam?: number | null;
}

export interface OrdenResumen {
    idSolicitud: number;
    folioOC: string;
    proveedor: string | null;
    sucursal: string | null;
    razonSocial: string | null;
    moneda: string | null;
    proyectoCliente: string | null;
    fechaEmisionOc: string;
    estatusEntrega: EstatusEntrega | null;
    partidasCopiadas: boolean;
    partidasTotal: number;
    partidasPendientes: number;
    fechaCompromisoMasProxima: string | null;
    partidasSinCompromiso: number;
    excesosPorAutorizar: number;
    sinFactura: boolean;
    tieneRecepcionHeredada: boolean;
}

export interface RecepcionHeredada {
    idRecepcion: number;
    fechaRecepcion: string;
}

export interface OcPartida {
    idOcPartida: number;
    numeroPartida: number;
    codigoProducto: string;
    descripcion: string;
    unidad: string | null;
    empresa: Empresa;
    cantidadSolicitada: number;
    precioUnitario: number;
    importeTotal: number;
    cantidadRecibida: number;
    cantidadDevuelta: number;
    cantidadNeta: number;
    cantidadPendiente: number;
    cantidadPorAutorizar: number;
    saldoCerrado: number;
    cerrada: boolean;
    cierreMotivo: string | null;
    fechaCompromiso: string | null;
    estatus: EstatusEntrega;
}

export interface RecepcionPartidaDetalle {
    idRecepcionPartida: number;
    idOcPartida: number;
    numeroPartida: number;
    codigoProducto: string;
    cantidadRecibida: number;
    estadoFisico: EstadoFisico;
    observaciones: string | null;
    estatus: EstatusLineaRecepcion;
    esExceso: boolean;
    motivoResolucion: string | null;
}

export interface RecepcionDetalle {
    idRecepcion: number;
    idSolicitud: number;
    folioOC: string;
    fechaRecepcionUtc: string;
    almacen: AlmacenRef | null;
    recibioUsuarioId: number;
    recibioNombre: string | null;
    facturaReferencia: string | null;
    sinFactura: boolean;
    observaciones: string | null;
    anulada: boolean;
    anuladaMotivo: string | null;
    reflejadoContpaq: boolean;
    folioContpaq: string | null;
    fechaReflejadoUtc: string | null;
    archivosCount: number;
    partidas: RecepcionPartidaDetalle[];
}

export interface Devolucion {
    idDevolucion: number;
    idSolicitud: number;
    folioOC: string;
    proveedor: string | null;
    idOcPartida: number;
    numeroPartida: number;
    codigoProducto: string;
    descripcionProducto: string;
    idRecepcionPartida: number | null;
    cantidad: number;
    motivo: MotivoDevolucion;
    descripcion: string;
    estatus: EstatusDevolucion;
    resolucion: ResolucionDevolucion | null;
    registradaPorUsuarioId: number;
    registradaPorNombre: string | null;
    fechaRegistroUtc: string;
    fechaCierreUtc: string | null;
    comentarioCierre: string | null;
}

export interface OrdenDetalle extends OrdenResumen {
    requiereSincronizar: boolean;
    puedeRecibir: boolean;
    recepcionHeredada: RecepcionHeredada | null;
    permisos: AlmacenPermisos;
    partidas: OcPartida[];
    recepciones: RecepcionDetalle[];
    devoluciones: Devolucion[];
}

export interface ResultadoSincronizacion {
    creadas: number;
    actualizadas: number;
    retiradas: number;
    advertencias: string[];
    orden: OrdenDetalle;
}

export interface FijarCompromisoRequest {
    fecha: string | null;
    idsOcPartida: number[] | null;
    observacion?: string | null;
}

export interface ResultadoCompromiso {
    omitidas: number[];
    orden: OrdenDetalle;
}

export interface RegistrarRecepcionPartidaRequest {
    idOcPartida: number;
    cantidadRecibida: number;
    estadoFisico: EstadoFisico;
    observaciones?: string | null;
}

export interface RegistrarRecepcionRequest {
    idAlmacen?: number | null;
    fechaRecepcionUtc?: string | null;
    facturaReferencia?: string | null;
    observaciones?: string | null;
    partidas: RegistrarRecepcionPartidaRequest[];
}

export interface ResultadoRegistrarRecepcion {
    idRecepcion: number;
    idsLineasConExceso: number[];
    estatusEntrega: EstatusEntrega | null;
    orden: OrdenDetalle;
}

export interface ResultadoRechazarLinea {
    idDevolucion: number;
    orden: OrdenDetalle;
}
