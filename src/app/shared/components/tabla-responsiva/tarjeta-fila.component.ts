import { Component, Input, booleanAttribute } from '@angular/core';

/**
 * Una fila de tabla vista como tarjeta en el celular: título e insignia arriba, subtítulo, los datos en dos
 * columnas y las acciones al final como botones de ancho completo. Todo lo que no se use no deja hueco.
 *
 * <app-tarjeta-fila>
 *   <span tarjeta-titulo>Técnico</span>
 *   <span tarjeta-insignia>Publicada</span>
 *   <span tarjeta-subtitulo>REQ-1 · Operaciones</span>
 *   <app-tarjeta-dato etiqueta="Plazas">0 / 2</app-tarjeta-dato>
 *   <app-tarjeta-dato etiqueta="Área" completo>Operaciones · Culiacán</app-tarjeta-dato>
 *   <a tarjeta-acciones mat-flat-button>Ver</a>
 * </app-tarjeta-fila>
 */
@Component({
    selector: 'app-tarjeta-fila',
    standalone: true,
    host: { class: 'block min-w-0' },
    template: `
        <div class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800" data-testid="tarjeta-fila">
            <div class="flex items-start gap-2">
                <div class="min-w-0 flex-1 break-words text-base font-bold text-gray-900 dark:text-gray-100" data-testid="tarjeta-titulo">
                    <ng-content select="[tarjeta-titulo]"></ng-content>
                </div>
                <div class="shrink-0 empty:hidden" data-testid="tarjeta-insignia">
                    <ng-content select="[tarjeta-insignia]"></ng-content>
                </div>
            </div>
            <div class="mt-0.5 min-w-0 break-words text-xs text-gray-500 empty:hidden dark:text-gray-400" data-testid="tarjeta-subtitulo">
                <ng-content select="[tarjeta-subtitulo]"></ng-content>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm empty:hidden" data-testid="tarjeta-datos">
                <ng-content></ng-content>
            </div>
            <div class="mt-4 flex flex-col gap-2 empty:hidden" data-testid="tarjeta-acciones">
                <ng-content select="[tarjeta-acciones]"></ng-content>
            </div>
        </div>
    `
})
export class TarjetaFilaComponent {}

/** Un «etiqueta: valor» dentro de la tarjeta. `completo` lo estira a las dos columnas (para textos largos). */
@Component({
    selector: 'app-tarjeta-dato',
    standalone: true,
    host: { class: 'block min-w-0', '[class.col-span-2]': 'completo' },
    template: `
        <span class="block text-[11px] font-medium text-gray-500 dark:text-gray-400">{{ etiqueta }}</span>
        <div class="break-words font-semibold text-gray-800 dark:text-gray-100"><ng-content></ng-content></div>
    `
})
export class TarjetaDatoComponent {
    @Input({ required: true }) etiqueta!: string;
    @Input({ transform: booleanAttribute }) completo = false;
}
