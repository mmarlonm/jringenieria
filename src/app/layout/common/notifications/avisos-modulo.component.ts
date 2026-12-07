import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { combineLatest, filter, startWith, Subscription } from 'rxjs';
import { NotificationsService } from './notifications.service';
import { Notification } from './notifications.types';
import { rutaDeAviso } from './badges-menu.service';

/** Cómo se llama el folio de cada tipo de aviso (ReferenciaId). */
export function folioDeAviso(a: Notification): string {
    const id = a.referenciaId;
    if (!id) return '—';
    if (a.tipo?.startsWith('Cotizacion')) return `Caso #${id}`; // Cotizacion1…5 y CotizacionPdf
    switch (a.tipo) {
        case 'Lead': return `Lead #${id}`;
        case 'Requerimiento': return `Req. #${id}`;
        case 'CotProducto': return `Cotización #${id}`;
        case 'Pedido': return `Pedido #${id}`;
        case 'Prospecto': return `Prospecto #${id}`;
        default: return `#${id}`;
    }
}

/**
 * Arriba de la pantalla de cualquier módulo: los avisos que llevan aquí, con su folio y su mensaje.
 * Al entrar se marcan leídos (así se borra el badge del menú) pero se siguen mostrando hasta salir del módulo.
 */
@Component({
    selector: 'app-avisos-modulo',
    standalone: true,
    imports: [CommonModule, MatButtonModule, MatIconModule],
    template: `
        <div *ngIf="avisos.length" data-testid="avisos-modulo"
             class="mx-4 sm:mx-8 mt-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 px-4 py-3">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                    <mat-icon class="icon-size-5 text-amber-600" svgIcon="heroicons_outline:bell-alert"></mat-icon>
                    {{ avisos.length === 1 ? 'Tienes 1 aviso en este módulo' : 'Tienes ' + avisos.length + ' avisos en este módulo' }}
                </div>
                <button mat-button type="button" class="text-xs" data-testid="avisos-entendido" (click)="avisos = []">
                    Entendido
                </button>
            </div>
            <ul class="mt-1 flex flex-col gap-1">
                <li *ngFor="let a of avisos" class="flex items-start gap-2 text-sm">
                    <span *ngIf="a.referenciaId" class="shrink-0 px-1.5 py-0.5 rounded bg-white dark:bg-gray-800 border border-amber-200 text-[11px] font-mono font-bold"
                          data-testid="aviso-folio">{{ folio(a) }}</span>
                    <button type="button" class="min-w-0 text-left hover:underline" [attr.data-testid]="'aviso-' + a.id" (click)="abrir(a)">
                        {{ a.description }}
                    </button>
                    <span class="ml-auto shrink-0 text-[11px] text-slate-500">{{ a.time | date:'dd/MM HH:mm' }}</span>
                </li>
            </ul>
        </div>
    `
})
export class AvisosModuloComponent implements OnInit, OnDestroy {
    avisos: Notification[] = [];
    private _sub?: Subscription;
    private _ruta: string | null = null;
    private _vistos = new Set<string>();

    constructor(private _notificaciones: NotificationsService, private _router: Router, private _cdr: ChangeDetectorRef) { }

    ngOnInit(): void {
        this._sub = combineLatest([
            this._notificaciones.notifications$,
            this._router.events.pipe(filter(e => e instanceof NavigationEnd), startWith(null))
        ]).subscribe(([avisos]) => {
            const ruta = rutaDeAviso(this._router.url);
            if (ruta !== this._ruta) {
                this._ruta = ruta;
                this.avisos = [];
                this._vistos.clear();
            }
            const nuevos = ruta ? (avisos || []).filter(a => !a.read && !this._vistos.has(a.id) && rutaDeAviso(a.link) === ruta) : [];
            if (!nuevos.length) return;
            nuevos.forEach(a => this._vistos.add(a.id));
            this.avisos = [...nuevos, ...this.avisos];
            this.marcarLeidos(nuevos.map(a => a.id));
            this._cdr.markForCheck();
        });
    }

    ngOnDestroy(): void {
        this._sub?.unsubscribe();
    }

    folio(a: Notification): string {
        return folioDeAviso(a);
    }

    /** Si el aviso lleva a un registro (p. ej. el pedido), lo abre. Ya se marcó leído al entrar. */
    abrir(a: Notification): void {
        if (a.link && a.link.split('?')[0] !== this._router.url.split('?')[0]) {
            this._router.navigateByUrl(a.link);
        }
    }

    private marcarLeidos(ids: string[]): void {
        // Uno tras otro: cada marca parte de la lista que dejó la anterior.
        const siguiente = (): void => {
            const id = ids.shift();
            if (id) this._notificaciones.markAsReadApi(id).subscribe({ next: siguiente, error: siguiente });
        };
        siguiente();
    }
}
