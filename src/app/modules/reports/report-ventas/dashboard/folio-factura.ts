/**
 * Ayudas para abrir en el Reporte de ventas la factura de un pedido (/reports/report-venta?folio=…&fecha=…).
 * El folio del pedido lo teclea una persona y el del reporte viene de CONTPAQi; se comparan con tolerancia
 * (mayúsculas, espacios, guiones y ceros a la izquierda no cuentan).
 */

export interface FolioNormalizado {
    /** Letras del inicio («FJRQ»); vacío si el folio es solo numérico. */
    serie: string;
    /** Dígitos sin ceros a la izquierda; vacío si no hay dígitos. */
    numero: string;
}

export function normalizarFolio(valor: unknown): FolioNormalizado {
    const limpio = String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const partes = /^([A-Z]*)(\d+)$/.exec(limpio);
    if (!partes) return { serie: limpio, numero: '' };
    return { serie: partes[1], numero: partes[2].replace(/^0+(?=\d)/, '') };
}

/**
 * Busca la fila cuyo folio coincide con el pedido. Primero exacta (serie y número); si el reporte trae el folio sin serie
 * (o el pedido lo escribió sin ella) se acepta por número solo cuando hay una única candidata: ante la duda no adivina.
 */
export function encontrarFilaPorFolio<T extends { folio?: unknown }>(filas: T[] | null | undefined, folio: string): T | undefined {
    const buscado = normalizarFolio(folio);
    if (!filas?.length || (!buscado.serie && !buscado.numero)) return undefined;

    const exactas = filas.filter((f) => {
        const n = normalizarFolio(f.folio);
        return (n.serie || n.numero) && n.serie === buscado.serie && n.numero === buscado.numero;
    });
    if (exactas.length) return exactas[0];

    if (!buscado.numero) return undefined;
    const porNumero = filas.filter((f) => {
        const n = normalizarFolio(f.folio);
        return n.numero === buscado.numero && (n.serie === '' || buscado.serie === '');
    });
    return porNumero.length === 1 ? porNumero[0] : undefined;
}

/** Del día `yyyy-MM-dd` (o una fecha ISO completa, de la que solo se toma el día) arma el rango de días completos alrededor. */
export function rangoAlrededorDe(fecha: string | null | undefined, diasAntes = 2, diasDespues = 2): { inicio: Date; fin: Date } | null {
    const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '');
    if (!partes) return null;
    const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
    const base = new Date(anio, mes - 1, dia);
    if (base.getFullYear() !== anio || base.getMonth() !== mes - 1 || base.getDate() !== dia) return null; // p. ej. 31 de febrero

    return {
        inicio: new Date(anio, mes - 1, dia - diasAntes, 0, 0, 0, 0),
        fin: new Date(anio, mes - 1, dia + diasDespues, 23, 59, 59, 999)
    };
}
