import { Injectable } from '@angular/core';
import { BackOrderFila } from '../almacen.types';
import { etiquetaEstatusEntrega, formatearFechaCalendario, hoyCalendarioMexico } from '../almacen.utils';

interface ColumnaBackOrders {
    encabezado: string;
    ancho: number;
    /** Formato de número de Excel; las columnas de texto no lo llevan. */
    formato?: string;
    valor: (fila: BackOrderFila) => string | number | null;
}

const FORMATO_CANTIDAD = '#,##0.####';
/** Las cantidades de factura admiten hasta 6 decimales (contrato v1.1 §0). */
const FORMATO_CANTIDAD_FACTURA = '#,##0.######';
const FORMATO_MONEDA = '#,##0.00';

/** Fecha de calendario a dd/MM/yyyy sin pasar por Date; sin fecha, celda vacía. */
function fecha(valor: string | null): string | null {
    return valor ? formatearFechaCalendario(valor) : null;
}

/**
 * Los 15 campos que pidió JR, en su orden, más lo devuelto y «Sin factura», y al final los tres de facturación
 * (Fase 2a): se agregaron al final para no mover las columnas que ya se usaban.
 */
export const COLUMNAS_BACK_ORDERS: readonly ColumnaBackOrders[] = [
    { encabezado: 'Folio OC', ancho: 14, valor: (f) => f.folioOC },
    { encabezado: 'Proveedor', ancho: 34, valor: (f) => f.proveedor },
    { encabezado: 'Fecha de emisión', ancho: 16, valor: (f) => fecha(f.fechaEmisionOc) },
    { encabezado: 'Código', ancho: 16, valor: (f) => f.codigoProducto },
    { encabezado: 'Descripción', ancho: 46, valor: (f) => f.descripcion },
    { encabezado: 'Cantidad solicitada', ancho: 14, formato: FORMATO_CANTIDAD, valor: (f) => f.cantidadSolicitada },
    { encabezado: 'Cantidad recibida (neta)', ancho: 16, formato: FORMATO_CANTIDAD, valor: (f) => f.cantidadRecibida },
    { encabezado: 'Cantidad pendiente', ancho: 14, formato: FORMATO_CANTIDAD, valor: (f) => f.cantidadPendiente },
    { encabezado: 'Precio unitario', ancho: 14, formato: FORMATO_MONEDA, valor: (f) => f.precioUnitario },
    { encabezado: 'Importe total de la compra', ancho: 18, formato: FORMATO_MONEDA, valor: (f) => f.importeTotalCompra },
    { encabezado: 'Importe pendiente', ancho: 16, formato: FORMATO_MONEDA, valor: (f) => f.importePendiente },
    { encabezado: 'Fecha compromiso', ancho: 16, valor: (f) => fecha(f.fechaCompromiso) },
    { encabezado: 'Fecha de última recepción', ancho: 18, valor: (f) => fecha(f.fechaUltimaRecepcion) },
    { encabezado: 'Estatus de entrega', ancho: 16, valor: (f) => (f.estatusEntrega ? etiquetaEstatusEntrega(f.estatusEntrega) : null) },
    { encabezado: 'Observaciones', ancho: 40, valor: (f) => f.observaciones },
    { encabezado: 'Cantidad devuelta', ancho: 14, formato: FORMATO_CANTIDAD, valor: (f) => f.cantidadDevuelta },
    { encabezado: 'Sin factura', ancho: 12, valor: (f) => (f.sinFactura ? 'Sí' : 'No') },
    { encabezado: 'Cantidad facturada', ancho: 14, formato: FORMATO_CANTIDAD_FACTURA, valor: (f) => f.cantidadFacturada },
    { encabezado: 'Cantidad pendiente de facturar', ancho: 18, formato: FORMATO_CANTIDAD_FACTURA, valor: (f) => f.cantidadPendienteFacturar },
    { encabezado: 'Folio factura', ancho: 24, valor: (f) => f.folioFactura }
];

@Injectable({
    providedIn: 'root'
})
export class BackOrdersExcelService {
    /** Arma el libro de Excel con todas las filas. `exceljs` se carga solo al exportar. */
    async generar(filas: readonly BackOrderFila[]): Promise<Blob> {
        const ExcelJS = (await import('exceljs')).default;
        const libro = new ExcelJS.Workbook();
        const hoja = libro.addWorksheet('Back Orders');

        hoja.columns = COLUMNAS_BACK_ORDERS.map((c) => ({
            header: c.encabezado,
            width: c.ancho,
            style: c.formato ? { numFmt: c.formato } : {}
        }));
        for (const fila of filas) {
            hoja.addRow(COLUMNAS_BACK_ORDERS.map((c) => c.valor(fila)));
        }

        const encabezado = hoja.getRow(1);
        encabezado.font = { bold: true };
        encabezado.alignment = { vertical: 'middle', wrapText: true };
        hoja.views = [{ state: 'frozen', ySplit: 1 }];

        const buffer = await libro.xlsx.writeBuffer();
        return new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
    }

    nombreArchivo(fechaIso: string): string {
        return `back-orders-${fechaIso}.xlsx`;
    }

    /** Genera el archivo y lo baja desde un enlace temporal del propio navegador (no hay ninguna URL del API). */
    async exportar(filas: readonly BackOrderFila[], ahora: Date = new Date()): Promise<void> {
        const blob = await this.generar(filas);
        const hoy = hoyCalendarioMexico(ahora);
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = this.nombreArchivo(hoy);
        document.body.appendChild(enlace);
        enlace.click();
        document.body.removeChild(enlace);
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
}
