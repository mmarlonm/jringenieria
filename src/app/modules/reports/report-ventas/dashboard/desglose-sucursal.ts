/**
 * Desglose de ventas por sucursal y empresa a partir del detalle de partidas de sp_CRM_DashboardVentas.
 *
 * Se arma con `netoMovimiento` (CNETO de cada partida, sin IVA): la suma de todas las partidas es exactamente la
 * venta sin IVA de los KPIs («UtilidadBruta»), así que el desglose cuadra con las tarjetas. La sucursal sale del
 * ALMACÉN de la partida, como lo hace el procedimiento: Santa Julia, CIAT y Tablero cuentan como Pachuca.
 */
export interface DesgloseSucursalSinIva {
    sucursal: string;
    fisicaSin: number;
    moralSin: number;
}

const ORDEN = ['Pachuca', 'Puebla', 'Querétaro'];

function sinAcentos(t: string): string {
    return t.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Sucursal de una partida a partir del texto «Sucursal» del detalle:
 * facturas y notas de crédito «Concepto (ALMACÉN)», notas de venta «Nota de Venta - ALMACÉN».
 */
export function sucursalDePartida(texto: string | null | undefined): string | null {
    const t = sinAcentos(String(texto || '').toUpperCase()).trim();
    if (!t) return null;
    const entreParentesis = t.match(/\(([^()]*)\)\s*$/);
    const almacen = entreParentesis ? entreParentesis[1] : t.startsWith('NOTA DE VENTA - ') ? t.substring('NOTA DE VENTA - '.length) : t;
    if (/PACHUCA|SANTA JULIA|CIAT|TABLERO/.test(almacen)) return 'Pachuca';
    if (almacen.includes('PUEBLA')) return 'Puebla';
    if (almacen.includes('QUERETARO')) return 'Querétaro';
    return null;
}

export function desgloseVentasPorSucursal(detalle: readonly any[] | null | undefined): DesgloseSucursalSinIva[] {
    const mapa = new Map<string, DesgloseSucursalSinIva>();
    for (const d of detalle || []) {
        const sucursal = sucursalDePartida(d?.sucursal) ?? 'Otras';
        const fila = mapa.get(sucursal) ?? { sucursal, fisicaSin: 0, moralSin: 0 };
        const neto = Number(d?.netoMovimiento) || 0;
        if (d?.esMoral) fila.moralSin += neto;
        else fila.fisicaSin += neto;
        mapa.set(sucursal, fila);
    }
    return Array.from(mapa.values())
        .filter((f) => f.sucursal !== 'Otras' || f.fisicaSin !== 0 || f.moralSin !== 0)
        .sort((a, b) => {
            const ia = ORDEN.indexOf(a.sucursal);
            const ib = ORDEN.indexOf(b.sucursal);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        });
}
