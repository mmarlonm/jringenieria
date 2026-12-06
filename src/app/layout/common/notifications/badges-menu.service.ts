import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { combineLatest, filter, startWith, Subscription } from 'rxjs';
import { FuseNavigationService } from '@fuse/components/navigation/navigation.service';
import { FuseNavigationItem } from '@fuse/components/navigation/navigation.types';
import { NavigationService } from 'app/core/navigation/navigation.service';
import { ChatStore } from 'app/modules/admin/chat/chat.store';
import { NotificationsService } from './notifications.service';
import { Notification } from './notifications.types';

/** Ruta del menú a la que pertenece un enlace: sin la query ni el id final (`/crm/pedidos/12` → `/crm/pedidos`). */
export function rutaDeAviso(link?: string | null): string | null {
    if (!link) return null;
    return link.split('?')[0].replace(/\/\d+$/, '') || null;
}

/** Avisos sin leer por ruta del menú. */
export function contarPorRuta(avisos: Notification[]): Map<string, number> {
    const conteo = new Map<string, number>();
    for (const a of avisos) {
        const ruta = !a.read && a.view !== false ? rutaDeAviso(a.link) : null;
        if (ruta) conteo.set(ruta, (conteo.get(ruta) ?? 0) + 1);
    }
    return conteo;
}

/** Como `contarPorRuta`, más los mensajes sin leer del chat (que no pasan por la campana) en la ruta `/chat`. */
export function conteoConChat(avisos: Notification[], chatNoLeidos: number): Map<string, number> {
    const conteo = contarPorRuta(avisos);
    if (chatNoLeidos > 0) conteo.set('/chat', (conteo.get('/chat') ?? 0) + chatNoLeidos);
    return conteo;
}

const MARCA = '_badgeAviso';

/**
 * Pone en cada opción del menú cuántos avisos sin leer tiene (y en sus padres la suma, para verlo con el grupo
 * cerrado). Solo quita los badges que puso él. Devuelve el total del subárbol.
 */
export function aplicarBadges(items: FuseNavigationItem[] | undefined, conteo: Map<string, number>): number {
    let total = 0;
    for (const item of items ?? []) {
        const propio = item.link ? conteo.get(rutaDeAviso(item.link)!) ?? 0 : 0;
        const n = propio + aplicarBadges(item.children, conteo);
        if (n > 0) {
            item.badge = { title: n > 99 ? '99+' : String(n), classes: 'px-2 bg-red-600 text-white rounded-full' };
            (item as any)[MARCA] = true;
        } else if ((item as any)[MARCA]) {
            delete item.badge;
            delete (item as any)[MARCA];
        }
        total += n;
    }
    return total;
}

/** Badges del menú a partir de las notificaciones sin leer (se recalculan con cada revisión y al navegar). */
@Injectable({ providedIn: 'root' })
export class BadgesMenuService {
    private _fuseNavigation = inject(FuseNavigationService);
    private _navigation = inject(NavigationService);
    private _notificaciones = inject(NotificationsService);
    private _chat = inject(ChatStore);
    private _router = inject(Router);
    private _sub?: Subscription;

    /** Se puede llamar muchas veces: se suscribe una sola. */
    iniciar(): void {
        this._sub ??= combineLatest([
            this._notificaciones.notifications$,
            this._navigation.navigation$,
            this._router.events.pipe(filter(e => e instanceof NavigationEnd), startWith(null)),
            this._chat.noLeidosTotal$
        ]).subscribe(([avisos, , , chatNoLeidos]) => setTimeout(() => this.aplicar(avisos, chatNoLeidos))); // el menú recibe su input después
    }

    aplicar(avisos: Notification[], chatNoLeidos = 0): void {
        const menu = this._fuseNavigation.getComponent<any>('mainNavigation');
        if (!menu?.navigation) return;
        aplicarBadges(menu.navigation, conteoConChat(avisos, chatNoLeidos));
        menu.refresh?.();
    }
}
