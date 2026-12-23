import {
    DiferenciaFactura,
    EstadoFisico,
    EstatusDestinoDevolucion,
    EstatusDevolucion,
    EstatusEntrega,
    EstatusFactura,
    EstatusFacturacion,
    EstatusLineaRecepcion,
    Empresa,
    MotivoDevolucion,
    ResolucionDevolucion,
    TipoFactura
} from './almacen.types';

export const ETIQUETAS_ESTATUS: Record<EstatusEntrega, string> = {
    Pendiente: 'Pendiente',
    Parcial: 'Parcial',
    Completa: 'Completa',
    Vencida: 'Vencida'
};

export const CLASES_ESTATUS: Record<EstatusEntrega, string> = {
    Pendiente: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
    Parcial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Completa: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Vencida: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

export const CLASE_SIN_ABRIR = 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

export const ETIQUETAS_ESTADO_FISICO: Record<EstadoFisico, string> = {
    Bueno: 'Bueno',
    Danado: 'Dañado',
    Incompleto: 'Incompleto'
};

export const CLASES_ESTADO_FISICO: Record<EstadoFisico, string> = {
    Bueno: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Danado: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    Incompleto: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
};

export const ETIQUETAS_ESTATUS_LINEA: Record<EstatusLineaRecepcion, string> = {
    Aceptada: 'Aceptada',
    PendienteAutorizacion: 'Pendiente de autorización',
    Rechazada: 'Rechazada'
};

export const CLASES_ESTATUS_LINEA: Record<EstatusLineaRecepcion, string> = {
    Aceptada: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    PendienteAutorizacion: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    Rechazada: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

/** Texto de ayuda de la marca «CONTPAQi» de una OC que se importó (no se registró en la aplicación). */
export function tituloOrigenContpaq(empresa: Empresa | null | undefined): string {
    const detalle = empresa === 'Moral' ? ' (persona moral)' : empresa === 'Fisica' ? ' (persona física)' : '';
    return `Se importó de CONTPAQi${detalle}`;
}

export function etiquetaEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? ETIQUETAS_ESTATUS[estatus] : 'Sin abrir';
}

export function claseEstatusEntrega(estatus: EstatusEntrega | null): string {
    return estatus ? CLASES_ESTATUS[estatus] : CLASE_SIN_ABRIR;
}

export function etiquetaEstadoFisico(estado: EstadoFisico): string {
    return ETIQUETAS_ESTADO_FISICO[estado];
}

export function claseEstadoFisico(estado: EstadoFisico): string {
    return CLASES_ESTADO_FISICO[estado];
}

export function etiquetaEstatusLinea(estatus: EstatusLineaRecepcion): string {
    return ETIQUETAS_ESTATUS_LINEA[estatus];
}

export function claseEstatusLinea(estatus: EstatusLineaRecepcion): string {
    return CLASES_ESTATUS_LINEA[estatus];
}

/** Formatea una fecha calendario yyyy-MM-dd a dd/MM/yyyy sin pasar por Date (inmune a zona horaria). */
export function formatearFechaCalendario(valor: string | null | undefined): string {
    if (!valor) {
        return '—';
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
    if (!match) {
        return '—';
    }
    const anio = Number(match[1]);
    const mes = Number(match[2]);
    const dia = Number(match[3]);
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
        return '—';
    }
    const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
    const diasPorMes = [31, bisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (dia > diasPorMes[mes - 1]) {
        return '—';
    }
    return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Formatea un instante UTC (ISO 8601; si viene sin zona se toma como UTC, que es como lo guarda el API)
 * como dd/MM/yyyy HH:mm en la hora de la Ciudad de México. Usa Intl porque el pipe `date` de Angular no acepta zonas IANA.
 */
export function formatearFechaHoraMexico(valor: string | null | undefined): string {
    const texto = valor?.trim();
    if (!texto) {
        return '—';
    }
    const traeZona = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto);
    const instante = new Date(traeZona ? texto : `${texto}Z`);
    if (Number.isNaN(instante.getTime())) {
        return '—';
    }
    try {
        const partes = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Mexico_City',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(instante);
        const parte = (tipo: string): string | undefined => partes.find((p) => p.type === tipo)?.value;
        const [dia, mes, anio, hora, minuto] = [parte('day'), parte('month'), parte('year'), parte('hour'), parte('minute')];
        return dia && mes && anio && hora && minuto ? `${dia}/${mes}/${anio} ${hora}:${minuto}` : '—';
    } catch {
        return '—';
    }
}

/** Devuelve la fecha de hoy (yyyy-MM-dd) en zona America/Mexico_City. */
export function hoyCalendarioMexico(ahora: Date = new Date()): string {
    try {
        const partes = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Mexico_City',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(ahora);
        const anio = partes.find((p) => p.type === 'year')?.value;
        const mes = partes.find((p) => p.type === 'month')?.value;
        const dia = partes.find((p) => p.type === 'day')?.value;
        if (anio && mes && dia) {
            return `${anio}-${mes}-${dia}`;
        }
    } catch {
        // Fallback a fecha local si el entorno no soporta zonas IANA.
    }
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
}

/** Extrae el `mensaje` del contrato de errores del API o devuelve un texto seguro en español. */
export function mensajeErrorAlmacen(err: unknown, fallback = 'Ocurrió un error al consultar Almacén.'): string {
    const e = err as { status?: number; error?: { mensaje?: unknown } | null } | null | undefined;
    const mensaje = e?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje.trim() !== '') {
        return mensaje.trim();
    }
    if (e?.status === 413) {
        return 'El archivo es demasiado grande.';
    }
    if (e?.status === 403) {
        return 'No tienes permiso para realizar esta acción.';
    }
    if (e?.status === 0) {
        return 'No se pudo conectar con el servidor.';
    }
    return fallback;
}

/** Longitud máxima del folio de CONTPAQi que se captura al marcar una recepción como reflejada. */
export const MAX_FOLIO_CONTPAQ = 50;

// ── Evidencia de recepciones ───────────────────────────────────────────────

/** Extensiones que acepta el API para la evidencia (contrato §5.1). */
export const EXTENSIONES_EVIDENCIA: readonly string[] = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];

/** Tamaño máximo de un archivo de evidencia: 10 MB. */
export const MAX_BYTES_EVIDENCIA = 10 * 1024 * 1024;

/**
 * Valida el archivo antes de subirlo (el API vuelve a validar). Devuelve el mensaje de error o `null` si es válido.
 */
export function validarArchivoEvidencia(archivo: { name: string; size: number }): string | null {
    const punto = archivo.name.lastIndexOf('.');
    const extension = punto >= 0 ? archivo.name.slice(punto + 1).toLowerCase() : '';
    if (!EXTENSIONES_EVIDENCIA.includes(extension)) {
        return 'Solo se aceptan archivos JPG, JPEG, PNG, WEBP o PDF.';
    }
    if (archivo.size <= 0) {
        return 'El archivo está vacío.';
    }
    if (archivo.size > MAX_BYTES_EVIDENCIA) {
        return 'El archivo pesa más de 10 MB.';
    }
    return null;
}

/** «500 B», «2.0 KB», «5.0 MB». */
export function formatearTamano(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Devoluciones ───────────────────────────────────────────────────────────

export const ETIQUETAS_ESTATUS_DEVOLUCION: Record<EstatusDevolucion, string> = {
    Abierta: 'Abierta',
    EnviadaProveedor: 'Enviada al proveedor',
    Resuelta: 'Resuelta',
    Cancelada: 'Cancelada'
};

export const CLASES_ESTATUS_DEVOLUCION: Record<EstatusDevolucion, string> = {
    Abierta: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    EnviadaProveedor: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    Resuelta: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Cancelada: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
};

export const ETIQUETAS_MOTIVO_DEVOLUCION: Record<MotivoDevolucion, string> = {
    Danado: 'Mercancía dañada',
    NoCorresponde: 'No corresponde a lo pedido',
    ExcedenteNoAutorizado: 'Excedente no autorizado',
    Calidad: 'Calidad',
    Otro: 'Otro'
};

export const ETIQUETAS_RESOLUCION_DEVOLUCION: Record<ResolucionDevolucion, string> = {
    Reposicion: 'Reposición',
    NotaCredito: 'Nota de crédito',
    SinCargo: 'Sin cargo',
    Otro: 'Otro'
};

/** Motivos que una persona puede elegir al registrar. `ExcedenteNoAutorizado` lo crea el sistema al rechazar un exceso. */
export const MOTIVOS_DEVOLUCION_MANUALES: readonly MotivoDevolucion[] = ['Danado', 'NoCorresponde', 'Calidad', 'Otro'];

export const RESOLUCIONES_DEVOLUCION: readonly ResolucionDevolucion[] = ['Reposicion', 'NotaCredito', 'SinCargo', 'Otro'];

export function etiquetaEstatusDevolucion(estatus: EstatusDevolucion): string {
    return ETIQUETAS_ESTATUS_DEVOLUCION[estatus];
}

export function claseEstatusDevolucion(estatus: EstatusDevolucion): string {
    return CLASES_ESTATUS_DEVOLUCION[estatus];
}

export function etiquetaMotivoDevolucion(motivo: MotivoDevolucion): string {
    return ETIQUETAS_MOTIVO_DEVOLUCION[motivo];
}

export function etiquetaResolucionDevolucion(resolucion: ResolucionDevolucion | null | undefined): string {
    return resolucion ? ETIQUETAS_RESOLUCION_DEVOLUCION[resolucion] : '—';
}

/** Transiciones válidas del contrato §6: Abierta → EnviadaProveedor|Cancelada; EnviadaProveedor → Resuelta|Cancelada; las demás son finales. */
export function destinosDevolucion(estatus: EstatusDevolucion): EstatusDestinoDevolucion[] {
    switch (estatus) {
        case 'Abierta':
            return ['EnviadaProveedor', 'Cancelada'];
        case 'EnviadaProveedor':
            return ['Resuelta', 'Cancelada'];
        default:
            return [];
    }
}

/** true si el número (o su texto) lleva más de 4 decimales significativos. */
export function tieneMasDeCuatroDecimales(valor: number | string | null | undefined): boolean {
    if (valor === null || valor === undefined || valor === '') {
        return false;
    }
    const texto = String(valor).trim();
    if (texto === '') {
        return false;
    }
    if (/e/i.test(texto)) {
        const num = Number(texto);
        if (!Number.isFinite(num)) {
            return false;
        }
        return Math.abs(Math.round(num * 10000) - num * 10000) > 1e-6;
    }
    const partes = texto.split('.');
    if (partes.length < 2) {
        return false;
    }
    const decimalesSinCeros = partes[1].replace(/0+$/, '');
    return decimalesSinCeros.length > 4;
}

// ── Facturas de proveedores — Fase 2a ────────────────────────────────────────

export const MAX_BYTES_XML_FACTURA = 2 * 1024 * 1024;
export const MAX_BYTES_PDF_FACTURA = 10 * 1024 * 1024;

export const ETIQUETAS_TIPO_FACTURA: Record<TipoFactura, string> = {
    Factura: 'Factura',
    Anticipo: 'Anticipo',
    NotaCredito: 'Nota de crédito',
    AjusteImporte: 'Ajuste por importe'
};

export const CLASES_TIPO_FACTURA: Record<TipoFactura, string> = {
    Factura: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    Anticipo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    NotaCredito: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    AjusteImporte: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300'
};

export const ETIQUETAS_ESTATUS_FACTURA: Record<EstatusFactura, string> = {
    Vigente: 'Vigente',
    PendienteRevision: 'Con diferencias',
    Anulada: 'Anulada'
};

export const CLASES_ESTATUS_FACTURA: Record<EstatusFactura, string> = {
    Vigente: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    PendienteRevision: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Anulada: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

export const ETIQUETAS_DIFERENCIA_FACTURA: Record<DiferenciaFactura, string> = {
    Cantidad: 'Cantidad',
    Precio: 'Precio',
    Moneda: 'Moneda',
    Rfc: 'RFC'
};

export function etiquetaTipoFactura(tipo: TipoFactura): string {
    return ETIQUETAS_TIPO_FACTURA[tipo];
}

export function claseTipoFactura(tipo: TipoFactura): string {
    return CLASES_TIPO_FACTURA[tipo];
}

export function etiquetaEstatusFactura(estatus: EstatusFactura): string {
    return ETIQUETAS_ESTATUS_FACTURA[estatus];
}

export function claseEstatusFactura(estatus: EstatusFactura): string {
    return CLASES_ESTATUS_FACTURA[estatus];
}

/** Facturación de una PARTIDA de la OC (contrato §2); no se confunde con el estatus de la FACTURA ni con el de entrega. */
export const ETIQUETAS_ESTATUS_FACTURACION: Record<EstatusFacturacion, string> = {
    SinFacturar: 'Sin facturar',
    Parcial: 'Facturada parcial',
    Facturada: 'Facturada',
    Excedida: 'Facturada de más'
};

export const CLASES_ESTATUS_FACTURACION: Record<EstatusFacturacion, string> = {
    SinFacturar: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
    Parcial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Facturada: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Excedida: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
};

export function etiquetaEstatusFacturacion(estatus: EstatusFacturacion): string {
    return ETIQUETAS_ESTATUS_FACTURACION[estatus];
}

export function claseEstatusFacturacion(estatus: EstatusFacturacion): string {
    return CLASES_ESTATUS_FACTURACION[estatus];
}

export function etiquetaDiferenciaFactura(diferencia: DiferenciaFactura): string {
    return ETIQUETAS_DIFERENCIA_FACTURA[diferencia];
}

/** Serie-Folio del CFDI; si no trae serie ni folio, los 8 primeros caracteres del UUID en minúsculas. */
export function formatearFolioFactura(
    serie: string | null | undefined,
    folio: string | null | undefined,
    uuid: string
): string {
    const s = serie?.trim() ?? '';
    const f = folio?.trim() ?? '';
    if (s && f) {
        return `${s}-${f}`;
    }
    if (f) {
        return f;
    }
    if (s) {
        return s;
    }
    return abreviarUuid(uuid);
}

export function abreviarUuid(uuid: string | null | undefined): string {
    const limpio = uuid?.trim() ?? '';
    return limpio ? limpio.slice(0, 8).toLowerCase() : '—';
}

export function formatearImporteFactura(valor: number, moneda = 'MXN'): string {
    const monto = new Intl.NumberFormat('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(valor);
    return `$${monto} ${moneda}`;
}

/** Muestra cantidades de factura (hasta 6 decimales) sin ceros inútiles a la derecha. */
export function formatearCantidadFactura(valor: number): string {
    return new Intl.NumberFormat('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 6
    }).format(valor);
}

/** true si el número (o su texto) lleva más de 6 decimales significativos. */
export function tieneMasDeSeisDecimales(valor: number | string | null | undefined): boolean {
    if (valor === null || valor === undefined || valor === '') {
        return false;
    }
    const texto = String(valor).trim();
    if (texto === '') {
        return false;
    }
    if (/e/i.test(texto)) {
        const num = Number(texto);
        if (!Number.isFinite(num)) {
            return false;
        }
        return Math.abs(Math.round(num * 1_000_000) - num * 1_000_000) > 1e-6;
    }
    const partes = texto.split('.');
    if (partes.length < 2) {
        return false;
    }
    const decimalesSinCeros = partes[1].replace(/0+$/, '');
    return decimalesSinCeros.length > 6;
}

/** Valida un archivo XML antes de enviarlo (el API vuelve a validar). Devuelve mensaje o `null`. */
export function validarArchivoXmlFactura(archivo: { name: string; size: number }): string | null {
    const punto = archivo.name.lastIndexOf('.');
    const extension = punto >= 0 ? archivo.name.slice(punto + 1).toLowerCase() : '';
    if (extension !== 'xml') {
        return 'Solo se aceptan archivos XML (.xml).';
    }
    if (archivo.size <= 0) {
        return 'El archivo XML está vacío.';
    }
    if (archivo.size > MAX_BYTES_XML_FACTURA) {
        return 'El archivo XML pesa más de 2 MB.';
    }
    return null;
}

/** Valida un archivo PDF opcional de factura antes de enviarlo (el API vuelve a validar). */
export function validarArchivoPdfFactura(archivo: { name: string; size: number }): string | null {
    const punto = archivo.name.lastIndexOf('.');
    const extension = punto >= 0 ? archivo.name.slice(punto + 1).toLowerCase() : '';
    if (extension !== 'pdf') {
        return 'El archivo opcional debe ser PDF (.pdf).';
    }
    if (archivo.size <= 0) {
        return 'El archivo PDF está vacío.';
    }
    if (archivo.size > MAX_BYTES_PDF_FACTURA) {
        return 'El archivo PDF pesa más de 10 MB.';
    }
    return null;
}
