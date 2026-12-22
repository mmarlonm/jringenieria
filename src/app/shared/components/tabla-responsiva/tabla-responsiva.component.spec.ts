import { BreakpointObserver } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, map } from 'rxjs';
import { CONSULTA_MOVIL, TablaEscritorioDirective, TablaResponsivaComponent, TablaTarjetasDirective } from './tabla-responsiva.component';

@Component({
    standalone: true,
    imports: [TablaResponsivaComponent, TablaEscritorioDirective, TablaTarjetasDirective],
    template: `
        <app-tabla-responsiva>
            <ng-template appTablaEscritorio><table data-testid="tabla"><tr><td>escritorio</td></tr></table></ng-template>
            <ng-template appTablaTarjetas><div data-testid="tarjetas">móvil</div></ng-template>
        </app-tabla-responsiva>
    `
})
class AnfitrionCompletoComponent {}

@Component({
    standalone: true,
    imports: [TablaResponsivaComponent, TablaEscritorioDirective],
    template: `
        <app-tabla-responsiva>
            <ng-template appTablaEscritorio><table data-testid="tabla"><tr><td>escritorio</td></tr></table></ng-template>
        </app-tabla-responsiva>
    `
})
class AnfitrionSoloTablaComponent {}

describe('TablaResponsivaComponent', () => {
    let movil$: BehaviorSubject<boolean>;
    let consultaPedida: string | undefined;

    function montar<T>(tipo: new () => T, esMovil: boolean): ComponentFixture<T> {
        movil$ = new BehaviorSubject<boolean>(esMovil);
        TestBed.configureTestingModule({
            imports: [tipo as never],
            providers: [
                {
                    provide: BreakpointObserver,
                    useValue: {
                        observe: (consulta: string) => {
                            consultaPedida = consulta;
                            return movil$.pipe(map((matches) => ({ matches, breakpoints: {} })));
                        }
                    }
                }
            ]
        });
        const fixture = TestBed.createComponent(tipo);
        fixture.detectChanges();
        return fixture;
    }

    const el = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;

    beforeEach(() => (consultaPedida = undefined));

    it('en pantalla grande muestra la tabla y no las tarjetas', () => {
        const f = montar(AnfitrionCompletoComponent, false);
        expect(el(f).querySelector('[data-testid="tabla"]')).not.toBeNull();
        expect(el(f).querySelector('[data-testid="tarjetas"]')).toBeNull();
    });

    it('en celular muestra las tarjetas y no la tabla', () => {
        const f = montar(AnfitrionCompletoComponent, true);
        expect(el(f).querySelector('[data-testid="tarjetas"]')).not.toBeNull();
        expect(el(f).querySelector('[data-testid="tabla"]')).toBeNull();
    });

    it('cambia al girar el celular o redimensionar la ventana, sin recargar', () => {
        const f = montar(AnfitrionCompletoComponent, false);

        movil$.next(true);
        f.detectChanges();
        expect(el(f).querySelector('[data-testid="tarjetas"]')).not.toBeNull();
        expect(el(f).querySelector('[data-testid="tabla"]')).toBeNull();

        movil$.next(false);
        f.detectChanges();
        expect(el(f).querySelector('[data-testid="tabla"]')).not.toBeNull();
        expect(el(f).querySelector('[data-testid="tarjetas"]')).toBeNull();
    });

    it('si la pantalla no definió tarjetas, en celular sigue mostrando la tabla', () => {
        const f = montar(AnfitrionSoloTablaComponent, true);
        expect(el(f).querySelector('[data-testid="tabla"]')).not.toBeNull();
    });

    it('el corte es el de Tailwind sm: menos de 640 px es celular', () => {
        montar(AnfitrionCompletoComponent, false);
        expect(CONSULTA_MOVIL).toBe('(max-width: 639.98px)');
        expect(consultaPedida).toBe(CONSULTA_MOVIL);
    });

    it('se comporta como bloque para ocupar todo el ancho', () => {
        const f = montar(AnfitrionCompletoComponent, false);
        expect(el(f).querySelector('app-tabla-responsiva')!.className).toContain('block');
    });
});
