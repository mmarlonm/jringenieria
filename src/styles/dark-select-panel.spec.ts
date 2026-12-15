import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { OverlayContainer } from '@angular/cdk/overlay';

@Component({
    standalone: true,
    imports: [MatSelectModule, MatFormFieldModule],
    template: `<mat-form-field><mat-label>Empresa</mat-label>
        <mat-select><mat-option value="0">Todas</mat-option><mat-option value="1">Física</mat-option></mat-select>
    </mat-form-field>`
})
class HostComponent { }

/** Modificaciones del CEO (14-dic-2026), punto 4: en modo oscuro las listas desplegables eran blancas con letras blancas. */
describe('Modo oscuro — listas desplegables (mat-select)', () => {
    let fixture: ComponentFixture<HostComponent>;
    let overlay: HTMLElement;

    const luminancia = (css: string): number => {
        const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        return m ? (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) : 255;
    };
    /** El fondo debe estar pintado (en las pruebas no se carga el tema de Material, así que sin la regla sale transparente). */
    const opaco = (css: string): boolean => !/rgba\(\d+,\s*\d+,\s*\d+,\s*0\)/.test(css) && css !== 'transparent';

    beforeEach(async () => {
        await TestBed.configureTestingModule({ imports: [HostComponent, NoopAnimationsModule] }).compileComponents();
        fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
        overlay = TestBed.inject(OverlayContainer).getContainerElement();
    });

    afterEach(() => document.body.classList.remove('dark'));

    async function abrir(): Promise<{ panel: HTMLElement; opcion: HTMLElement }> {
        (fixture.nativeElement.querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return {
            panel: overlay.querySelector('.mat-mdc-select-panel') as HTMLElement,
            opcion: overlay.querySelector('.mat-mdc-option .mdc-list-item__primary-text') as HTMLElement
        };
    }

    it('En_modo_oscuro_el_fondo_de_la_lista_es_oscuro_y_las_letras_claras', async () => {
        document.body.classList.add('dark');
        const { panel, opcion } = await abrir();
        expect(panel).toBeTruthy();
        expect(opaco(getComputedStyle(panel).backgroundColor)).withContext('el fondo debe estar pintado').toBeTrue();
        expect(luminancia(getComputedStyle(panel).backgroundColor)).withContext('fondo del panel').toBeLessThan(90);
        expect(luminancia(getComputedStyle(opcion).color)).withContext('letra de la opción').toBeGreaterThan(180);
    });

    it('En_modo_claro_la_regla_oscura_no_se_aplica', async () => {
        const { panel } = await abrir();
        const fondo = getComputedStyle(panel).backgroundColor;
        expect(!opaco(fondo) || luminancia(fondo) > 200).withContext(fondo).toBeTrue();
    });
});
