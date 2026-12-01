import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

const PREFIJO_ALMACEN = 'filtros-abiertos:';

/**
 * Panel de filtros que se sube y baja con una pestañita pegada a su borde inferior.
 * Pensado para las pantallas donde los filtros ocupan mucho espacio: al subirlos, la tabla o los gráficos ganan lugar.
 *
 * Uso:  <app-filtros-colapsables [(abierto)]="mostrarFiltros" clave="control-ejecucion" [activos]="filtrosActivos"> …filtros… </app-filtros-colapsables>
 *
 * - `abierto`: estado (admite `[(abierto)]`). Empieza como lo mande la pantalla (por defecto abierto).
 * - `clave`: si se da, el estado se recuerda en este navegador para esa pantalla (si el almacenamiento falla, sigue funcionando).
 * - `activos`: cantidad de filtros aplicados; se muestra en la pestaña cuando el panel está subido, para no olvidar que hay filtros.
 */
@Component({
    selector: 'app-filtros-colapsables',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    styles: [`
        :host { display: block; }
        .cuerpo { display: grid; grid-template-rows: 1fr; transition: grid-template-rows 220ms ease; }
        .cuerpo.cerrado { grid-template-rows: 0fr; }
        .cuerpo > .interior { min-height: 0; overflow: hidden; }
        /* Abierto: deja ver los bordes de enfoque de los campos y las listas; cerrado: nada alcanzable con Tab */
        .cuerpo:not(.cerrado) > .interior { overflow: visible; transition: none; }
        .cuerpo.cerrado > .interior { visibility: hidden; transition: visibility 0s linear 220ms; }
        @media (prefers-reduced-motion: reduce) { .cuerpo { transition: none; } }
    `],
    template: `
        <div class="cuerpo" [class.cerrado]="!abierto" [attr.aria-hidden]="!abierto" data-testid="filtros-cuerpo">
            <div class="interior" [attr.inert]="abierto ? null : ''">
                <ng-content></ng-content>
            </div>
        </div>
        <div class="flex justify-center -mb-3 mt-1 relative z-10">
            <button type="button"
                    (click)="alternar()"
                    [attr.aria-expanded]="abierto"
                    [attr.aria-label]="abierto ? 'Ocultar filtros' : 'Mostrar filtros'"
                    class="group inline-flex items-center gap-1 h-5 px-3 rounded-full border border-slate-200 bg-white shadow-sm text-[10px] font-bold uppercase tracking-wide text-slate-500 hover:text-indigo-600 hover:border-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 transition-colors"
                    data-testid="filtros-pestana">
                <mat-icon class="icon-size-4 !w-4 !h-4 !text-[16px] leading-none">{{ abierto ? 'expand_less' : 'expand_more' }}</mat-icon>
                <span>{{ abierto ? 'Ocultar filtros' : 'Mostrar filtros' }}</span>
                <span *ngIf="!abierto && activos > 0"
                      class="ml-1 min-w-4 h-4 px-1 inline-flex items-center justify-center rounded-full bg-indigo-600 text-white text-[9px]"
                      data-testid="filtros-activos">{{ activos }}</span>
            </button>
        </div>
    `
})
export class FiltrosColapsablesComponent implements OnInit {
    @Input() abierto = true;
    @Output() abiertoChange = new EventEmitter<boolean>();
    /** Identificador de la pantalla para recordar el estado en este navegador. */
    @Input() clave: string | null = null;
    /** Filtros aplicados en este momento (se muestra en la pestaña con el panel subido). */
    @Input() activos = 0;

    constructor(private _cdr: ChangeDetectorRef) {}

    ngOnInit(): void {
        const guardado = this.leerGuardado();
        if (guardado !== null && guardado !== this.abierto) {
            this.abierto = guardado;
            // Se avisa a la pantalla fuera de la detección de cambios en curso (evita NG0100 en modo desarrollo).
            queueMicrotask(() => {
                this.abiertoChange.emit(this.abierto);
                this._cdr.markForCheck();
            });
        }
    }

    alternar(): void {
        this.abierto = !this.abierto;
        this.abiertoChange.emit(this.abierto);
        this.guardar();
        this._cdr.markForCheck();
    }

    private leerGuardado(): boolean | null {
        if (!this.clave) return null;
        try {
            const v = localStorage.getItem(PREFIJO_ALMACEN + this.clave);
            return v === '1' ? true : v === '0' ? false : null;
        } catch {
            return null;
        }
    }

    private guardar(): void {
        if (!this.clave) return;
        try {
            localStorage.setItem(PREFIJO_ALMACEN + this.clave, this.abierto ? '1' : '0');
        } catch {
            /* sin almacenamiento disponible: el panel funciona igual, solo no recuerda */
        }
    }
}
