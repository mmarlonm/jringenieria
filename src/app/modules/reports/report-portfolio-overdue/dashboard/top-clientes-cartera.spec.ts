import { agruparCarteraPorCliente, FilaCartera } from './top-clientes-cartera';

/** Modificaciones del CEO (14-dic-2026), punto 5: top de clientes por cartera, agrupado por cliente y no por factura. */
describe('agruparCarteraPorCliente', () => {
    const fila = (cliente: string, documento: string, saldoPendiente: number, estatus: string): FilaCartera =>
        ({ cliente, documento, saldoPendiente, estatus });

    const filas: FilaCartera[] = [
        fila('MANANTIALES PEÑAFIEL', 'F-1', 100, 'VENCIDO'),
        fila('MANANTIALES PEÑAFIEL', 'F-2', 250, 'VENCIDO'),
        fila('MANANTIALES PEÑAFIEL', 'F-9', 999, 'POR VENCER'),
        fila('XEMORTIZ', 'F-3', 300, 'VENCIDO'),
        fila('DESARROLLOS INVI', 'F-4', 40, 'VENCIDO'),
        fila('DESARROLLOS INVI', 'F-5', 500, 'POR VENCER')
    ];

    it('Junta_las_facturas_vencidas_de_un_cliente_en_un_solo_registro_con_sus_folios', () => {
        const top = agruparCarteraPorCliente(filas, 'VENCIDO', 10);
        const mana = top.filter(x => x.cliente === 'MANANTIALES PEÑAFIEL');
        expect(mana.length).withContext('un solo registro por cliente').toBe(1);
        expect(mana[0].saldo).toBe(350);
        expect(mana[0].folios).toEqual(['F-1', 'F-2']);
    });

    it('Ordena_de_mayor_a_menor_por_saldo', () => {
        const top = agruparCarteraPorCliente(filas, 'VENCIDO', 10);
        expect(top.map(x => x.cliente)).toEqual(['MANANTIALES PEÑAFIEL', 'XEMORTIZ', 'DESARROLLOS INVI']);
        expect(top.map(x => x.saldo)).toEqual([350, 300, 40]);
    });

    it('Limita_a_los_N_clientes_pedidos', () => {
        expect(agruparCarteraPorCliente(filas, 'VENCIDO', 2).map(x => x.cliente)).toEqual(['MANANTIALES PEÑAFIEL', 'XEMORTIZ']);
    });

    it('Por_vencer_usa_solo_las_facturas_por_vencer', () => {
        const top = agruparCarteraPorCliente(filas, 'POR VENCER', 10);
        expect(top.map(x => x.cliente)).toEqual(['MANANTIALES PEÑAFIEL', 'DESARROLLOS INVI']);
        expect(top[0].saldo).toBe(999);
        expect(top[1].folios).toEqual(['F-5']);
    });

    it('Agrupa_sin_importar_mayusculas_ni_espacios_sobrantes_y_omite_saldos_no_positivos', () => {
        const top = agruparCarteraPorCliente([
            fila('Alfa ', 'A-1', 10, 'VENCIDO'),
            fila('ALFA', 'A-2', 5, 'VENCIDO'),
            fila('Beta', 'B-1', 50, 'VENCIDO'),
            fila('Beta', 'B-2', -50, 'VENCIDO')
        ], 'VENCIDO', 10);
        expect(top.length).toBe(1);
        expect(top[0].saldo).toBe(15);
        expect(top[0].folios).toEqual(['A-1', 'A-2']);
    });

    it('Una_lista_vacia_o_un_N_invalido_no_truena', () => {
        expect(agruparCarteraPorCliente([], 'VENCIDO', 5)).toEqual([]);
        expect(agruparCarteraPorCliente(filas, 'VENCIDO', 0)).toEqual([]);
    });
});
