import { Directive, HostListener, Input } from '@angular/core';

/**
 * Botón que abre el calendario de un `<input type="date">`.
 * Uso: `<input #desde type="date" ...>` y `<button type="button" [appAbrirCalendario]="desde">`.
 * Si el navegador no sabe abrirlo (showPicker), deja el cursor en el campo.
 */
@Directive({
    selector: '[appAbrirCalendario]',
    standalone: true
})
export class AbrirCalendarioDirective {
    @Input('appAbrirCalendario') campo: HTMLInputElement | null = null;

    @HostListener('click', ['$event'])
    abrir(evento?: Event): void {
        evento?.stopPropagation();
        const input = this.campo;
        if (!input || input.disabled) return;
        try {
            if (typeof input.showPicker === 'function') {
                input.showPicker();
            } else {
                input.focus();
            }
        } catch {
            input.focus();
        }
    }
}
