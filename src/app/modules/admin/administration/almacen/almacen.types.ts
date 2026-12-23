// Contratos del módulo Almacén — Fase 1 (v1.4) y Fase 2a (v1.0).
// Espejo de api/Almacen: JSON en camelCase, enums como cadenas y fechas de calendario yyyy-MM-dd.

export type EstatusEntrega = 'Pendiente' | 'Parcial' | 'Completa' | 'Vencida';
export type FiltroEstatusOrden = EstatusEntrega | 'SinAbrir';
export type EstadoFisico = 'Bueno' | 'Danado' | 'Incompleto';
export type EstatusLineaRecepcion = 'Aceptada' | 'PendienteAutorizacion' | 'Rechazada';
export type MotivoDevolucion = 'Danado' | 'NoCorresponde' | 'ExcedenteNoAutorizado' | 'Calidad' | 'Otro';
export type EstatusDevolucion = 'Abierta' | 'EnviadaProveedor' | 'Resuelta' | 'Cancelada';
export type ResolucionDevolucion = 'Reposicion' | 'NotaCredito' | 'SinCargo' | 'Otro';
export type Empresa = 'Fisica' | 'Moral';
export type TipoFactura = 'Factura' | 'Anticipo' | 'NotaCredito' | 'AjusteImporte';
export type TipoComprobante = 'I' | 'E';
export type EstatusFactura = 'Vigente' | 'PendienteRevision' | 'Anulada';
export type EstatusFacturacion = 'SinFacturar' | 'Parcial' | 'Facturada' | 'Excedida';
export type DiferenciaFactura = 'Cantidad' | 'Precio' | 'Moneda' | 'Rfc';
export type FiltroFacturacionBackOrders = 'RecibidoSinFacturar' | 'FacturadoSinRecibir';
export type MotivoSugerenciaLiga = 'EquivalenciaConocida' | 'MismoCodigo' | 'DescripcionSimilar' | 'Compatible';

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

/** Alta de un almacén del catálogo (contrato §3). */
export interface CrearAlmacenRequest {
    codigoContpaq: number | null;
    nombre: string;
    sucursal: string | null;
}

/**
 * Cambio de un almacén. Ojo: `sucursal: null` significa «no cambiar»; para borrar la sucursal se manda `''`.
 */
export interface ActualizarAlmacenRequest extends CrearAlmacenRequest {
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
    facturasRegistrar: boolean;
    facturasRevisar: boolean;
    /** Traer a Almacén las OC pendientes de CONTPAQi (permiso `almacen.ordenes.importar`). */
    importar: boolean;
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
    facturasPorRevisar: number;
    /** La OC se trajo de CONTPAQi y no se registró en la aplicación. */
    origenContpaq: boolean;
    /** Empresa de CONTPAQi de donde se trajo; `null` si no se importó. */
    empresaContpaq: Empresa | null;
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
    cantidadFacturada: number;
    cantidadPendienteFacturar: number;
    estatusFacturacion: EstatusFacturacion;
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
    facturas: FacturaResumen[];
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

// ── Devoluciones (contrato §6) ─────────────────────────────────────────────

export type EstatusDestinoDevolucion = 'EnviadaProveedor' | 'Resuelta' | 'Cancelada';

export interface FiltroDevoluciones {
    estatus?: EstatusDevolucion | '' | null;
    idSolicitud?: number | null;
    proveedor?: string | null;
    pagina?: number | null;
    tam?: number | null;
}

export interface RegistrarDevolucionRequest {
    idSolicitud: number;
    idOcPartida: number;
    idRecepcionPartida?: number | null;
    cantidad: number;
    motivo: MotivoDevolucion;
    descripcion: string;
}

export interface CambiarEstatusDevolucionRequest {
    estatus: EstatusDestinoDevolucion;
    resolucion?: ResolucionDevolucion | null;
    comentario?: string | null;
}

// ── Pendientes de reflejar en CONTPAQi (contrato §7) ───────────────────────

export interface FiltroPendientesReflejar {
    sucursal?: string | null;
    /** yyyy-MM-dd */
    desde?: string | null;
    /** yyyy-MM-dd */
    hasta?: string | null;
}

/** Archivo de evidencia de una recepción (foto o PDF de la remisión). */
export interface ArchivoEvidencia {
    nombre: string;
    tamanoBytes: number;
    /** Fecha y hora UTC en que se subió. */
    fechaUtc: string;
}

/** Conteos del tablero de alertas de Almacén (contrato §7). */
export interface AlertasAlmacen {
    vencidas: number;
    sinFechaCompromiso: number;
    excesosPorAutorizar: number;
    sinFactura: number;
    pendientesReflejar: number;
    devolucionesAbiertas: number;
    recibidoSinFacturar: number;
    facturadoSinRecibir: number;
    facturasPorRevisar: number;
}

export interface FiltroBackOrders {
    proveedor?: string | null;
    sucursal?: string | null;
    producto?: string | null;
    /** yyyy-MM-dd */
    compromisoDesde?: string | null;
    /** yyyy-MM-dd */
    compromisoHasta?: string | null;
    estatus?: EstatusEntrega | '' | null;
    incluirCompletas?: boolean;
    facturacion?: FiltroFacturacionBackOrders | '' | null;
}

/** Una partida de OC con lo que falta por llegar (contrato §7). Las fechas son de calendario (yyyy-MM-dd). */
export interface BackOrderFila {
    folioOC: string;
    proveedor: string | null;
    sucursal: string | null;
    razonSocial: string | null;
    idSolicitud: number;
    idOcPartida: number;
    fechaEmisionOc: string | null;
    codigoProducto: string;
    descripcion: string;
    cantidadSolicitada: number;
    /** Cantidad NETA: recibida menos devuelta. */
    cantidadRecibida: number;
    cantidadPendiente: number;
    precioUnitario: number;
    importeTotalCompra: number;
    importePendiente: number;
    fechaCompromiso: string | null;
    fechaUltimaRecepcion: string | null;
    estatusEntrega: EstatusEntrega | null;
    observaciones: string | null;
    cantidadDevuelta: number;
    sinFactura: boolean;
    /** Reservados para la Fase 2: hoy siempre `null`. */
    cantidadFacturada: number | null;
    cantidadPendienteFacturar: number | null;
    folioFactura: string | null;
}

export interface ResultadoBackOrders {
    total: number;
    items: BackOrderFila[];
}

export interface PendienteReflejar {
    idRecepcion: number;
    idSolicitud: number;
    folioOC: string;
    proveedor: string | null;
    sucursal: string | null;
    razonSocial: string | null;
    fechaRecepcionUtc: string;
    recibioNombre: string | null;
    diasPendiente: number;
    sinFactura: boolean;
}

// ── Facturas de proveedores — Fase 2a (contrato v1.0, §4–§6) ──────────────

export interface FacturaOrdenRef {
    idSolicitud: number;
    folioOC: string;
}

export interface FacturaResumen {
    idFactura: number;
    uuid: string;
    serie: string | null;
    folio: string | null;
    tipo: TipoFactura;
    /** Fecha de calendario yyyy-MM-dd. */
    fechaCfdi: string;
    moneda: string;
    total: number;
    emisorRfc: string;
    emisorNombre: string;
    estatus: EstatusFactura;
    tieneDiferencias: boolean;
    diferenciasPendientes: boolean;
    ordenes: FacturaOrdenRef[];
    cargadaEnUtc: string;
}

export interface CfdiRelacionado {
    tipoRelacion: string;
    uuid: string;
}

export interface FacturaConcepto {
    idConcepto: number;
    indice: number;
    claveProdServ: string | null;
    noIdentificacion: string | null;
    descripcion: string;
    claveUnidad: string | null;
    unidad: string | null;
    cantidad: number;
    valorUnitario: number;
    importe: number;
    descuento: number;
    cantidadLigada: number;
    cantidadDisponible: number;
}

export interface FacturaLigaDetalle {
    idLiga: number;
    idConcepto: number;
    idOcPartida: number;
    numeroPartida: number;
    codigoProducto: string;
    cantidad: number;
    precioNetoXml: number;
    precioOc: number;
    diferencias: DiferenciaFactura[];
}

export interface FacturaOrdenDetalle {
    idSolicitud: number;
    folioOC: string;
    importeAplicado: number | null;
    diferencias: DiferenciaFactura[];
    diferenciasAceptadas: boolean;
    aceptadaPorNombre: string | null;
    aceptadaEnUtc: string | null;
    aceptadaMotivo: string | null;
    ligas: FacturaLigaDetalle[];
}

export interface FacturaDetalle {
    idFactura: number;
    uuid: string;
    serie: string | null;
    folio: string | null;
    tipo: TipoFactura;
    tipoComprobante: TipoComprobante;
    /** Fecha de calendario yyyy-MM-dd. */
    fechaCfdi: string;
    moneda: string;
    tipoCambio: number | null;
    subtotal: number;
    descuento: number;
    impuestosTrasladados: number;
    total: number;
    emisorRfc: string;
    emisorNombre: string;
    receptorRfc: string;
    receptorNombre: string;
    estatus: EstatusFactura;
    anuladaMotivo: string | null;
    anuladaPorNombre: string | null;
    anuladaEnUtc: string | null;
    cargadaPorUsuarioId: number;
    cargadaPorNombre: string | null;
    cargadaEnUtc: string;
    tieneXml: boolean;
    tienePdf: boolean;
    cfdiRelacionados: CfdiRelacionado[];
    conceptos: FacturaConcepto[];
    ordenes: FacturaOrdenDetalle[];
}

export interface CfdiConceptoPropuesta {
    indice: number;
    claveProdServ: string | null;
    noIdentificacion: string | null;
    descripcion: string;
    claveUnidad: string | null;
    unidad: string | null;
    cantidad: number;
    valorUnitario: number;
    importe: number;
    descuento: number;
}

export interface CfdiPropuesta {
    uuid: string;
    serie: string | null;
    folio: string | null;
    /** Fecha de calendario yyyy-MM-dd. */
    fechaCfdi: string;
    tipoComprobante: TipoComprobante;
    moneda: string;
    tipoCambio: number | null;
    subtotal: number;
    descuento: number;
    impuestosTrasladados: number;
    total: number;
    emisorRfc: string;
    emisorNombre: string;
    receptorRfc: string;
    receptorNombre: string;
    cfdiRelacionados: CfdiRelacionado[];
    conceptos: CfdiConceptoPropuesta[];
}

export interface SugerenciaLiga {
    indiceConcepto: number;
    idOcPartida: number;
    motivo: MotivoSugerenciaLiga;
}

export interface FacturaDuplicadaInfo {
    idFactura: number;
    tipo: TipoFactura;
    estatus: EstatusFactura;
    ordenes: FacturaOrdenRef[];
    disponible: boolean;
}

export interface FacturaPropuesta {
    cfdi: CfdiPropuesta;
    tipoPropuesto: TipoFactura;
    sugerencias: SugerenciaLiga[];
    duplicada: FacturaDuplicadaInfo | null;
}

export interface CrearFacturaLigaRequest {
    indiceConcepto: number;
    idOcPartida: number;
    cantidad: number;
}

export interface CrearFacturaDatos {
    tipo: TipoFactura;
    ligas: CrearFacturaLigaRequest[];
    importeAplicado: number | null;
}

export interface LigarFacturaLigaRequest {
    idConcepto: number;
    idOcPartida: number;
    cantidad: number;
}

export interface LigarFacturaRequest {
    ligas: LigarFacturaLigaRequest[];
    importeAplicado: number | null;
}

export interface FiltroFacturas {
    estatus?: EstatusFactura | '' | null;
    texto?: string | null;
    sucursal?: string | null;
    pagina?: number | null;
    tam?: number | null;
}

export interface FiltroEquivalencias {
    rfcEmisor?: string | null;
    texto?: string | null;
    pagina?: number | null;
    tam?: number | null;
}

export interface FacturaContpaqItem {
    folioFiscalUuid: string | null;
    folioProveedor: string | null;
    totalFactura: number;
    saldoPendiente: number;
    coincideUuid: boolean;
}

export interface OrdenContpaqVerificacion {
    idSolicitud: number;
    folioOC: string;
    /** `null` si la OC todavía no tiene partidas copiadas (no se sabe contra qué empresa cruzar). */
    empresa: Empresa | null;
    facturas: FacturaContpaqItem[];
}

export interface VerificacionContpaq {
    disponible: boolean;
    mensaje: string | null;
    ordenes: OrdenContpaqVerificacion[];
}

export interface EquivalenciaCodigo {
    idEquivalencia: number;
    rfcEmisor: string;
    codigoProveedor: string;
    codigoJr: string;
    actualizadaEnUtc: string;
}

/** Resultado de traer a Almacén las OC pendientes de CONTPAQi (POST ordenes/importar-contpaqi). */
export interface ImportacionOcResultado {
    /** OC que no estaban en Almacén y se crearon. */
    nuevas: number;
    /** OC que ya estaban (importadas antes o registradas en la aplicación). */
    yaExistian: number;
    /** OC de un concepto de CONTPAQi sin sucursal asignada: no se importaron. */
    sinSucursal: number;
    /** Copias importadas que Compras ya había registrado en la aplicación (la misma OC dos veces): se quitaron las que no tenían movimiento. */
    depuradas: number;
    /** OC que no se pudieron importar (por ejemplo, sin folio), con el motivo. */
    errores: string[];
}
