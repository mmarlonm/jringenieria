import { FuseNavigationItem } from '@fuse/components/navigation/navigation.types';
import { Notification } from './notifications.types';
import { aplicarBadges, conteoConChat, contarPorRuta, rutaDeAviso } from './badges-menu.service';

const aviso = (id: string, link: string, read = false): Notification =>
    ({ id, link, read, view: true, time: '2026-12-05T10:00:00Z' });

describe('Badges del menú', () => {
    it('la ruta de un aviso es su enlace sin id final ni query', () => {
        expect(rutaDeAviso('/crm/pedidos/12')).toBe('/crm/pedidos');
        expect(rutaDeAviso('/dashboards/quote-products/7')).toBe('/dashboards/quote-products');
        expect(rutaDeAviso('/dashboards/tasks?id=3')).toBe('/dashboards/tasks');
        expect(rutaDeAviso('/engineering/solicitud-cliente')).toBe('/engineering/solicitud-cliente');
        expect(rutaDeAviso(undefined)).toBeNull();
    });

    it('cuenta solo los no leídos por ruta', () => {
        const c = contarPorRuta([aviso('1', '/crm/pedidos/1'), aviso('2', '/crm/pedidos/2'), aviso('3', '/crm/pedidos/3', true), aviso('4', '/crm/leads')]);
        expect(c.get('/crm/pedidos')).toBe(2);
        expect(c.get('/crm/leads')).toBe(1);
    });

    it('pone el badge en la opción y la suma en su grupo; lo quita cuando ya no hay avisos', () => {
        const pedidos: FuseNavigationItem = { id: 'p', type: 'basic', link: '/crm/pedidos' };
        const leads: FuseNavigationItem = { id: 'l', type: 'basic', link: '/crm/leads' };
        const grupo: FuseNavigationItem = { id: 'g', type: 'collapsable', children: [pedidos, leads] };

        aplicarBadges([grupo], contarPorRuta([aviso('1', '/crm/pedidos/1'), aviso('2', '/crm/leads'), aviso('3', '/crm/leads')]));
        expect(pedidos.badge?.title).toBe('1');
        expect(leads.badge?.title).toBe('2');
        expect(grupo.badge?.title).toBe('3');

        aplicarBadges([grupo], contarPorRuta([aviso('2', '/crm/leads')]));
        expect(pedidos.badge).toBeUndefined();
        expect(grupo.badge?.title).toBe('1');
    });

    it('suma los no leídos del chat y los avisos de pendientes a la entrada Chat', () => {
        const chat: FuseNavigationItem = { id: 'chat', type: 'basic', link: '/chat' };
        const conteo = conteoConChat([aviso('1', '/chat?c=4&p=1'), aviso('2', '/crm/pedidos/1')], 3);
        aplicarBadges([chat], conteo);
        expect(chat.badge?.title).toBe('4');
        expect(conteo.get('/crm/pedidos')).toBe(1);
    });

    it('sin no leídos del chat ni avisos, la entrada Chat no lleva badge', () => {
        const chat: FuseNavigationItem = { id: 'chat', type: 'basic', link: '/chat' };
        aplicarBadges([chat], conteoConChat([], 0));
        expect(chat.badge).toBeUndefined();
    });

    it('no toca los badges que ya traía el menú', () => {
        const nuevo: FuseNavigationItem = { id: 'n', type: 'basic', link: '/x', badge: { title: 'NUEVO' } };
        aplicarBadges([nuevo], new Map());
        expect(nuevo.badge?.title).toBe('NUEVO');
    });
});
