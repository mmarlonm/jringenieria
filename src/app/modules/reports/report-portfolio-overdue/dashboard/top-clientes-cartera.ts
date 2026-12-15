/** Lo mínimo que necesita el top de la fila de cartera (una por factura). */
export interface FilaCartera {
    cliente: string;
    documento: string;
    saldoPendiente: number;
    estatus: string;
}

export interface ClienteCartera {
    cliente: string;
    /** Suma del saldo pendiente de sus facturas con ese estatus. */
    saldo: number;
    /** Folios de las facturas que se sumaron, en el orden en que llegaron. */
    folios: string[];
}

/** Cantidades que se pueden elegir en el selector «Top N». */
export const OPCIONES_TOP_CLIENTES = [5, 10, 15, 20, 25, 30];

/**
 * Agrupa por cliente las facturas de un estatus ('VENCIDO' o 'POR VENCER'): un registro por cliente con la suma de su
 * saldo, los folios sumados, de mayor a menor, y se queda con los primeros N. Los clientes cuya suma no es positiva
 * (por ejemplo, notas de crédito sin aplicar) no entran al top.
 */
export function agruparCarteraPorCliente(filas: FilaCartera[], estatus: string, n: number): ClienteCartera[] {
    if (!Array.isArray(filas) || !(n > 0)) return [];

    const porCliente = new Map<string, ClienteCartera>();
    for (const f of filas) {
        if (f.estatus !== estatus) continue;
        const nombre = (f.cliente ?? '').trim();
        const clave = nombre.toUpperCase();
        const actual = porCliente.get(clave) ?? { cliente: nombre, saldo: 0, folios: [] };
        actual.saldo += f.saldoPendiente || 0;
        if (f.documento && !actual.folios.includes(f.documento)) actual.folios.push(f.documento);
        porCliente.set(clave, actual);
    }

    return [...porCliente.values()]
        .filter(c => c.saldo > 0)
        .sort((a, b) => b.saldo - a.saldo)
        .slice(0, n);
}
