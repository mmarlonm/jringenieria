import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { FiltrosColapsablesComponent } from './filtros-colapsables.component';

@Component({
    standalone: true,
    imports: [FiltrosColapsablesComponent],
    template: `
        <app-filtros-colapsables [(abierto)]="abierto" [clave]="clave" [activos]="activos">
            <input id="campo" />
        </app-filtros-colapsables>
    `
})
class AnfitrionComponent {
    abierto = true;
    clave: string | null = null;
    activos = 0;
}

describe('FiltrosColapsablesComponent', () => {
    let fixture: ComponentFixture<AnfitrionComponent>;
    let host: AnfitrionComponent;

    const el = () => fixture.nativeElement as HTMLElement;
    const pestana = () => el().querySelector('[data-testid="filtros-pestana"]') as HTMLButtonElement;
    const cuerpo = () => el().querySelector('[data-testid="filtros-cuerpo"]') as HTMLElement;

    beforeEach(async () => {
        try { localStorage.clear(); } catch { /* sin almacenamiento */ }
        await TestBed.configureTestingModule({ imports: [AnfitrionComponent, NoopAnimationsModule] }).compileComponents();
        fixture = TestBed.createComponent(AnfitrionComponent);
        host = fixture.componentInstance;
    });

    it('Empieza_abierto_y_muestra_los_filtros_con_su_pestana', () => {
        fixture.detectChanges();
        expect(cuerpo().classList.contains('cerrado')).toBeFalse();
        expect(el().querySelector('#campo')).toBeTruthy();
        expect(pestana().textContent).toContain('Ocultar filtros');
        expect(pestana().getAttribute('aria-expanded')).toBe('true');
    });

    it('Al_dar_clic_en_la_pestana_se_suben_los_filtros_y_la_pantalla_lo_sabe', () => {
        fixture.detectChanges();
        pestana().click();
        fixture.detectChanges();

        expect(host.abierto).toBeFalse();
        expect(cuerpo().classList.contains('cerrado')).toBeTrue();
        expect(cuerpo().getAttribute('aria-hidden')).toBe('true');
        expect(el().querySelector('.interior')?.hasAttribute('inert')).toBeTrue();
        expect(pestana().textContent).toContain('Mostrar filtros');
        expect(pestana().getAttribute('aria-expanded')).toBe('false');
    });

    it('Un_segundo_clic_los_vuelve_a_bajar', () => {
        fixture.detectChanges();
        pestana().click();
        fixture.detectChanges();
        pestana().click();
        fixture.detectChanges();

        expect(host.abierto).toBeTrue();
        expect(cuerpo().classList.contains('cerrado')).toBeFalse();
        expect(el().querySelector('.interior')?.hasAttribute('inert')).toBeFalse();
    });

    it('Si_la_pantalla_lo_cierra_por_codigo_el_panel_se_sube', () => {
        fixture.detectChanges();
        host.abierto = false;
        fixture.detectChanges();
        expect(cuerpo().classList.contains('cerrado')).toBeTrue();
    });

    it('Con_el_panel_subido_la_pestana_muestra_cuantos_filtros_hay_aplicados', () => {
        host.activos = 3;
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="filtros-activos"]')).toBeNull(); // abierto: no hace falta

        pestana().click();
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="filtros-activos"]')?.textContent?.trim()).toBe('3');

        host.activos = 0;
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="filtros-activos"]')).toBeNull();
    });

    it('Con_clave_recuerda_el_estado_entre_visitas', fakeAsync(() => {
        host.clave = 'pantalla-prueba';
        fixture.detectChanges();
        pestana().click();
        fixture.detectChanges();
        expect(localStorage.getItem('filtros-abiertos:pantalla-prueba')).toBe('0');
        fixture.destroy();

        // otra visita: la pantalla pide abierto, pero el usuario lo había subido
        fixture = TestBed.createComponent(AnfitrionComponent);
        host = fixture.componentInstance;
        host.clave = 'pantalla-prueba';
        fixture.detectChanges();
        flushMicrotasks();
        fixture.detectChanges();

        expect(host.abierto).toBeFalse();
        expect(cuerpo().classList.contains('cerrado')).toBeTrue();
    }));

    it('Sin_clave_no_guarda_nada', () => {
        fixture.detectChanges();
        pestana().click();
        expect(localStorage.length).toBe(0);
    });

    it('Si_el_almacenamiento_falla_el_panel_sigue_funcionando', () => {
        spyOn(Storage.prototype, 'getItem').and.throwError('bloqueado');
        spyOn(Storage.prototype, 'setItem').and.throwError('bloqueado');
        host.clave = 'x';
        fixture.detectChanges();

        expect(() => pestana().click()).not.toThrow();
        fixture.detectChanges();
        expect(host.abierto).toBeFalse();
    });
});
