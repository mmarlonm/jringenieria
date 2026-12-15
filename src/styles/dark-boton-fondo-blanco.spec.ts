import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

@Component({
    standalone: true,
    template: `<button id="b" class="dark:bg-white dark:text-slate-900" style="color: rgb(15, 23, 42); background: rgb(255, 255, 255)">
        <span id="s">Nueva encuesta</span><i id="i"></i></button>
        <div id="otro"><span id="s2">Texto normal</span></div>`
})
class HostComponent { }

/** Botones y pestañas con fondo blanco en modo oscuro (dark:bg-white): sus letras salían blancas sobre blanco. */
describe('Modo oscuro — texto dentro de un botón con fondo blanco', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
        document.body.style.setProperty('--fuse-text-default', 'rgb(241, 245, 249)');
        document.body.classList.add('dark');
    });
    afterEach(() => {
        document.body.classList.remove('dark');
        document.body.style.removeProperty('--fuse-text-default');
    });

    it('El_texto_del_boton_hereda_el_color_oscuro_del_boton', () => {
        const f = TestBed.createComponent(HostComponent);
        f.detectChanges();
        const span = f.nativeElement.querySelector('#s') as HTMLElement;
        expect(getComputedStyle(span).color).toBe('rgb(15, 23, 42)');
    });

    it('El_resto_de_los_textos_siguen_usando_el_color_claro_del_tema_oscuro', () => {
        const f = TestBed.createComponent(HostComponent);
        f.detectChanges();
        const span = f.nativeElement.querySelector('#s2') as HTMLElement;
        expect(getComputedStyle(span).color).toBe('rgb(241, 245, 249)');
    });
});
