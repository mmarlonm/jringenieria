import { ComponentFixture, tick } from '@angular/core/testing';

/**
 * Elige una opción de un mat-select como lo haría una persona: abre el selector del campo con esa etiqueta y da clic a la
 * opción. Se usa dentro de `fakeAsync`. Sirve para probar que cambiar un filtro dispara la consulta.
 */
export function elegirOpcion(fixture: ComponentFixture<unknown>, etiqueta: string, texto: RegExp): void {
    const campos = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-form-field'));
    const campo = campos.find((c) => c.querySelector('mat-label')?.textContent?.trim() === etiqueta);
    if (!campo) {
        throw new Error(`No hay un campo «${etiqueta}» en la pantalla`);
    }
    (campo.querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    fixture.detectChanges();
    tick();

    const opcion = Array.from(document.querySelectorAll('mat-option')).find((o) => texto.test(o.textContent ?? ''));
    if (!opcion) {
        throw new Error(`El campo «${etiqueta}» no tiene una opción que coincida con ${texto}`);
    }
    (opcion as HTMLElement).click();
    fixture.detectChanges();
    tick();
}
