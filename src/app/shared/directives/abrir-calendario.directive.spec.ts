import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AbrirCalendarioDirective } from './abrir-calendario.directive';

@Component({
    standalone: true,
    imports: [AbrirCalendarioDirective],
    template: `
        <input #fecha type="date" [disabled]="bloqueado" />
        <button id="abrir" type="button" [appAbrirCalendario]="fecha">calendario</button>`
})
class PruebaComponent {
    bloqueado = false;
}

describe('AbrirCalendarioDirective', () => {
    function montar() {
        const fixture = TestBed.createComponent(PruebaComponent);
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        return {
            fixture,
            input: root.querySelector('input') as HTMLInputElement,
            boton: root.querySelector('#abrir') as HTMLButtonElement
        };
    }

    it('abre el calendario del campo con showPicker', () => {
        const { input, boton } = montar();
        const abrir = jasmine.createSpy('showPicker');
        (input as any).showPicker = abrir;
        boton.click();
        expect(abrir).toHaveBeenCalledTimes(1);
    });

    it('si el navegador no sabe abrirlo, deja el cursor en el campo', () => {
        const { input, boton } = montar();
        (input as any).showPicker = undefined;
        const foco = spyOn(input, 'focus');
        boton.click();
        expect(foco).toHaveBeenCalled();
    });

    it('si showPicker falla, deja el cursor en el campo en vez de romper', () => {
        const { input, boton } = montar();
        (input as any).showPicker = () => { throw new DOMException('no', 'NotAllowedError'); };
        const foco = spyOn(input, 'focus');
        expect(() => boton.click()).not.toThrow();
        expect(foco).toHaveBeenCalled();
    });

    it('con el campo deshabilitado no hace nada', () => {
        const { fixture, input, boton } = montar();
        fixture.componentInstance.bloqueado = true;
        fixture.detectChanges();
        const abrir = jasmine.createSpy('showPicker');
        (input as any).showPicker = abrir;
        boton.click();
        expect(abrir).not.toHaveBeenCalled();
    });
});
