import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import { Component, ContentChild, Directive, TemplateRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** Mismo corte que `sm` de Tailwind: por debajo de 640 px se considera celular. */
export const CONSULTA_MOVIL = '(max-width: 639.98px)';

/** La tabla de siempre: es lo que se ve en pantalla grande. */
@Directive({ selector: 'ng-template[appTablaEscritorio]', standalone: true })
export class TablaEscritorioDirective {
    readonly plantilla = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Las tarjetas (una por fila, con `app-tarjeta-fila`) que se ven en el celular. */
@Directive({ selector: 'ng-template[appTablaTarjetas]', standalone: true })
export class TablaTarjetasDirective {
    readonly plantilla = inject<TemplateRef<unknown>>(TemplateRef);
}

/**
 * Muestra la tabla en pantalla grande y tarjetas en el celular. Solo se dibuja una de las dos (no se duplican filas
 * en el DOM) y cambia sola al girar el aparato. Si la pantalla no define tarjetas, deja la tabla en todos lados,
 * así que se puede adoptar pantalla por pantalla sin riesgo.
 *
 * <app-tabla-responsiva>
 *   <ng-template appTablaEscritorio> …la tabla de siempre… </ng-template>
 *   <ng-template appTablaTarjetas>
 *     <app-tarjeta-fila *ngFor="let fila of filas"> … </app-tarjeta-fila>
 *   </ng-template>
 * </app-tabla-responsiva>
 */
@Component({
    selector: 'app-tabla-responsiva',
    standalone: true,
    imports: [NgTemplateOutlet],
    host: { class: 'block' },
    template: `
        @if (mostrarTarjetas) {
            <div class="flex flex-col gap-3" data-testid="vista-tarjetas">
                <ng-container *ngTemplateOutlet="tarjetas!.plantilla"></ng-container>
            </div>
        } @else if (escritorio) {
            <ng-container *ngTemplateOutlet="escritorio.plantilla"></ng-container>
        }
    `
})
export class TablaResponsivaComponent {
    @ContentChild(TablaEscritorioDirective) escritorio?: TablaEscritorioDirective;
    @ContentChild(TablaTarjetasDirective) tarjetas?: TablaTarjetasDirective;

    private readonly _movil = toSignal(
        inject(BreakpointObserver)
            .observe(CONSULTA_MOVIL)
            .pipe(map((estado) => estado.matches)),
        { initialValue: false }
    );

    get mostrarTarjetas(): boolean {
        return this._movil() && !!this.tarjetas;
    }
}
