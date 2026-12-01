import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModoIva } from 'app/shared/utils/iva';

const PREFIJO = 'modo-iva:';

/**
 * Selector «Sin IVA | Con IVA» para las gráficas y rankings de un reporte. Con `clave`, recuerda la elección de cada
 * usuario en su navegador (si el almacenamiento falla, sigue funcionando).
 */
@Component({
    selector: 'app-selector-iva',
    standalone: true,
    imports: [CommonModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="inline-flex items-center rounded-full border border-gray-200 bg-white p-0.5 text-xs font-semibold shadow-sm"
             role="radiogroup" aria-label="Importes con o sin IVA" data-testid="selector-iva">
            <button type="button" role="radio" [attr.aria-checked]="modo === 'sin'"
                    class="px-3 py-1 rounded-full transition-colors"
                    [ngClass]="modo === 'sin' ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:text-indigo-600'"
                    (click)="elegir('sin')" data-testid="iva-sin">Sin IVA</button>
            <button type="button" role="radio" [attr.aria-checked]="modo === 'con'"
                    class="px-3 py-1 rounded-full transition-colors"
                    [ngClass]="modo === 'con' ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:text-indigo-600'"
                    (click)="elegir('con')" data-testid="iva-con">Con IVA</button>
        </div>
    `
})
export class SelectorIvaComponent implements OnInit {
    @Input() modo: ModoIva = 'sin';
    @Output() modoChange = new EventEmitter<ModoIva>();
    @Input() clave: string | null = null;

    constructor(private _cdr: ChangeDetectorRef) {}

    ngOnInit(): void {
        const guardado = this.leer();
        if (guardado && guardado !== this.modo) {
            this.modo = guardado;
            // fuera de la detección de cambios en curso (evita NG0100 en la pantalla)
            queueMicrotask(() => {
                this.modoChange.emit(this.modo);
                this._cdr.markForCheck();
            });
        }
    }

    elegir(modo: ModoIva): void {
        if (modo === this.modo) return;
        this.modo = modo;
        this.modoChange.emit(modo);
        this.guardar();
        this._cdr.markForCheck();
    }

    private leer(): ModoIva | null {
        if (!this.clave) return null;
        try {
            const v = localStorage.getItem(PREFIJO + this.clave);
            return v === 'con' || v === 'sin' ? v : null;
        } catch {
            return null;
        }
    }

    private guardar(): void {
        if (!this.clave) return;
        try {
            localStorage.setItem(PREFIJO + this.clave, this.modo);
        } catch {
            /* sin almacenamiento: funciona igual, solo no recuerda */
        }
    }
}
