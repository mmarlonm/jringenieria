/** Tasa general de IVA en México (la que usan las sucursales de JR). */
export const TASA_IVA = 0.16;

/** Base con la que se muestran gráficas y rankings: importes sin IVA o con IVA. */
export type ModoIva = 'sin' | 'con';

function redondear(v: number): number {
    return Math.round((Number(v) || 0) * 100) / 100;
}

/** Importe con IVA calculado al 16% a partir del importe sin IVA (para cuando el dato real no existe). */
export function conIvaEstimado(sinIva: number | null | undefined): number {
    return redondear((Number(sinIva) || 0) * (1 + TASA_IVA));
}

/** Importe sin IVA calculado al 16% a partir del importe con IVA (para cuando el dato real no existe). */
export function sinIvaEstimado(conIva: number | null | undefined): number {
    return redondear((Number(conIva) || 0) / (1 + TASA_IVA));
}

/** Par de importes de un mismo concepto. */
export interface ParIva {
    sin: number;
    con: number;
}

/** El importe que corresponde al modo elegido. */
export function enModo(par: ParIva, modo: ModoIva): number {
    return modo === 'con' ? par.con : par.sin;
}

/** Suma pares de importes (p. ej. de varios gastos). */
export function sumarPares<T>(items: readonly T[], par: (item: T) => ParIva): ParIva {
    return items.reduce<ParIva>((acc, it) => {
        const p = par(it);
        return { sin: redondear(acc.sin + (Number(p.sin) || 0)), con: redondear(acc.con + (Number(p.con) || 0)) };
    }, { sin: 0, con: 0 });
}

/**
 * IVA real del periodo según los KPIs de sp_CRM_DashboardVentas / sp_CRM_DashboardVentasPorAgente:
 * TotalVentas = CNETO + CIMPUESTO1 (con IVA) y UtilidadBruta = CNETO (sin IVA). Si no hay datos, 16%.
 */
export function factorIvaDeKpis(kpis: { totalVentas?: number; utilidadBruta?: number } | null | undefined): number {
    const con = Number(kpis?.totalVentas) || 0;
    const sin = Number(kpis?.utilidadBruta) || 0;
    return con !== 0 && sin !== 0 && con / sin > 0 ? con / sin : 1 + TASA_IVA;
}

/**
 * Series de las gráficas de los reportes de ventas en la base elegida. En esos procedimientos vienen CON IVA las ventas
 * por mes, clientes, vendedores y marcas/líneas, y SIN IVA los productos; lo que no está en la base pedida se convierte
 * con el factor del periodo. No modifica la respuesta original. Las metas (sin IVA) no se tocan.
 */
export function seriesVentasEnModo(resp: any, modo: ModoIva, factor: number): any {
    if (!resp) return resp;
    const aSin = (v: any) => (Number(v) || 0) / factor;
    const aCon = (v: any) => (Number(v) || 0) * factor;
    if (modo === 'con') {
        return {
            ...resp,
            topProductos: (resp.topProductos || []).map((x: any) => ({ ...x, totalVendido: aCon(x.totalVendido) }))
        };
    }
    return {
        ...resp,
        ventasPorMes: (resp.ventasPorMes || []).map((x: any) => ({ ...x, totalMes: aSin(x.totalMes) })),
        topVendedores: (resp.topVendedores || []).map((x: any) => ({ ...x, totalVendido: aSin(x.totalVendido) })),
        topClientes: (resp.topClientes || []).map((x: any) => ({ ...x, totalComprado: aSin(x.totalComprado) })),
        ventasPorClasificacion: (resp.ventasPorClasificacion || []).map((x: any) => ({ ...x, totalVendido: aSin(x.totalVendido) }))
    };
}
