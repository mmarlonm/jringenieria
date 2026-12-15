import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModoIva } from 'app/shared/utils/iva';

/** Etiqueta pequeña junto a un título para decir en qué base están sus importes: «con IVA» o «sin IVA». */
@Component({
    selector: 'app-etiqueta-iva',
    standalone: true,
    imports: [CommonModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<span class="ml-1 inline-flex items-center rounded-full px-2 py-0.5 align-middle text-[10px] font-semibold normal-case tracking-normal"
        [ngClass]="modo === 'con' ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-200' : 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-200'"
        data-testid="etiqueta-iva">{{ modo === 'con' ? 'con IVA' : 'sin IVA' }}</span>`
})
export class EtiquetaIvaComponent {
    @Input() modo: ModoIva = 'sin';
}
