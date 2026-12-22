import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TarjetaDatoComponent, TarjetaFilaComponent } from './tarjeta-fila.component';

@Component({
    standalone: true,
    imports: [TarjetaFilaComponent, TarjetaDatoComponent],
    template: `
        <app-tarjeta-fila>
            <span tarjeta-titulo>Técnico electricista</span>
            <span tarjeta-insignia>En aprobación</span>
            <span tarjeta-subtitulo>REQ-1 · Operaciones</span>
            <app-tarjeta-dato etiqueta="Plazas">0 / 2</app-tarjeta-dato>
            <app-tarjeta-dato etiqueta="Área" completo>Operaciones · Culiacán</app-tarjeta-dato>
            <a tarjeta-acciones>Ver vacante</a>
        </app-tarjeta-fila>
    `
})
class AnfitrionCompletoComponent {}

@Component({
    standalone: true,
    imports: [TarjetaFilaComponent, TarjetaDatoComponent],
    template: `
        <app-tarjeta-fila>
            <span tarjeta-titulo>Solo título</span>
            <app-tarjeta-dato etiqueta="Dato">1</app-tarjeta-dato>
        </app-tarjeta-fila>
    `
})
class AnfitrionMinimoComponent {}

describe('TarjetaFilaComponent', () => {
    function montar<T>(tipo: new () => T): HTMLElement {
        const fixture: ComponentFixture<T> = TestBed.createComponent(tipo);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }
    const zona = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;

    beforeEach(() => TestBed.configureTestingModule({ imports: [AnfitrionCompletoComponent, AnfitrionMinimoComponent] }));

    it('pone cada pieza en su lugar: título, insignia, subtítulo, datos y acciones', () => {
        const el = montar(AnfitrionCompletoComponent);

        expect(zona(el, 'tarjeta-titulo').textContent).toContain('Técnico electricista');
        expect(zona(el, 'tarjeta-insignia').textContent).toContain('En aprobación');
        expect(zona(el, 'tarjeta-subtitulo').textContent).toContain('REQ-1 · Operaciones');
        expect(zona(el, 'tarjeta-datos').textContent).toContain('0 / 2');
        expect(zona(el, 'tarjeta-acciones').textContent).toContain('Ver vacante');
    });

    it('los datos no se mezclan con el título ni con las acciones', () => {
        const el = montar(AnfitrionCompletoComponent);

        expect(zona(el, 'tarjeta-titulo').textContent).not.toContain('Plazas');
        expect(zona(el, 'tarjeta-acciones').textContent).not.toContain('Plazas');
        expect(zona(el, 'tarjeta-datos').textContent).not.toContain('Técnico electricista');
    });

    it('cada dato muestra su etiqueta y su valor', () => {
        const el = montar(AnfitrionCompletoComponent);
        const datos = Array.from(el.querySelectorAll('app-tarjeta-dato')).map((d) => [
            d.children[0].textContent!.trim(),
            d.children[1].textContent!.trim()
        ]);
        expect(datos).toEqual([
            ['Plazas', '0 / 2'],
            ['Área', 'Operaciones · Culiacán']
        ]);
    });

    it('un dato «completo» ocupa las dos columnas y uno normal solo una', () => {
        const el = montar(AnfitrionCompletoComponent);
        const [plazas, area] = Array.from(el.querySelectorAll('app-tarjeta-dato'));
        expect(plazas.className).not.toContain('col-span-2');
        expect(area.className).toContain('col-span-2');
    });

    it('los datos van en dos columnas', () => {
        const el = montar(AnfitrionCompletoComponent);
        expect(zona(el, 'tarjeta-datos').className).toContain('grid-cols-2');
    });

    it('lo que no se usa (subtítulo, insignia, acciones) no deja huecos', () => {
        const el = montar(AnfitrionMinimoComponent);
        for (const id of ['tarjeta-insignia', 'tarjeta-subtitulo', 'tarjeta-acciones']) {
            expect(zona(el, id).className).withContext(id).toContain('empty:hidden');
            expect(zona(el, id).childNodes.length).withContext(id).toBe(0);
        }
    });

    it('el texto largo se parte en vez de ensanchar la tarjeta', () => {
        const el = montar(AnfitrionCompletoComponent);
        expect(zona(el, 'tarjeta-titulo').className).toContain('break-words');
        expect(zona(el, 'tarjeta-titulo').className).toContain('min-w-0');
        expect(el.querySelector('app-tarjeta-dato')!.className).toContain('min-w-0');
    });

    it('trae variante para modo oscuro', () => {
        const el = montar(AnfitrionCompletoComponent);
        expect(zona(el, 'tarjeta-fila').className).toContain('dark:bg-gray-800');
    });
});
