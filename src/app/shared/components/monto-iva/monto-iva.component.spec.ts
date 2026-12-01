import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es-MX';
import { MontoIvaComponent } from './monto-iva.component';
import { SelectorIvaComponent } from '../selector-iva/selector-iva.component';
import { conIvaEstimado, enModo, sinIvaEstimado, sumarPares, ModoIva } from 'app/shared/utils/iva';

registerLocaleData(localeEs);

@Component({
    standalone: true,
    imports: [MontoIvaComponent, SelectorIvaComponent],
    template: `
        <app-selector-iva [(modo)]="modo" [clave]="clave"></app-selector-iva>
        <app-monto-iva [sinIva]="sin" [conIva]="con" [principal]="modo" [estimado]="estimado" clasePrincipal="text-2xl"></app-monto-iva>
    `
})
class AnfitrionComponent {
    modo: ModoIva = 'sin';
    sin = 1000;
    con = 1160;
    estimado: ModoIva | null = null;
    clave: string | null = null;
}

describe('IVA en reportes', () => {
    describe('utilidades', () => {
        it('Calcula_al_16_por_ciento_y_redondea_a_centavos', () => {
            expect(conIvaEstimado(1000)).toBe(1160);
            expect(sinIvaEstimado(1160)).toBe(1000);
            expect(sinIvaEstimado(100)).toBe(86.21);
            expect(conIvaEstimado(null)).toBe(0);
            expect(sinIvaEstimado(undefined)).toBe(0);
        });

        it('Suma_pares_y_elige_por_modo', () => {
            const par = sumarPares([{ c: 100, i: 16 }, { c: 50.5, i: 8.08 }], (x) => ({ sin: x.c, con: x.c + x.i }));
            expect(par).toEqual({ sin: 150.5, con: 174.58 });
            expect(enModo(par, 'sin')).toBe(150.5);
            expect(enModo(par, 'con')).toBe(174.58);
        });
    });

    describe('componentes', () => {
        let fixture: ComponentFixture<AnfitrionComponent>;
        const el = () => fixture.nativeElement as HTMLElement;
        const principal = () => el().querySelector('[data-testid="monto-principal"]')!.textContent!.trim();
        const secundario = () => el().querySelector('[data-testid="monto-secundario"]')!.textContent!.replace(/\s+/g, ' ').trim();

        beforeEach(async () => {
            try { localStorage.clear(); } catch { /* */ }
            await TestBed.configureTestingModule({ imports: [AnfitrionComponent, NoopAnimationsModule] }).compileComponents();
            fixture = TestBed.createComponent(AnfitrionComponent);
        });

        it('Muestra_grande_el_del_modo_y_abajo_el_otro_rotulado', () => {
            fixture.detectChanges();
            expect(principal()).toContain('1,000.00');
            expect(secundario()).toContain('con IVA');
            expect(secundario()).toContain('1,160.00');
            expect(el().querySelector('[data-testid="monto-principal"]')!.classList).toContain('text-2xl');
        });

        it('El_selector_cambia_cual_va_grande', () => {
            fixture.detectChanges();
            (el().querySelector('[data-testid="iva-con"]') as HTMLButtonElement).click();
            fixture.detectChanges();

            expect(fixture.componentInstance.modo).toBe('con');
            expect(principal()).toContain('1,160.00');
            expect(secundario()).toContain('sin IVA');
            expect(secundario()).toContain('1,000.00');
            expect(el().querySelector('[data-testid="iva-con"]')!.getAttribute('aria-checked')).toBe('true');
        });

        it('Marca_con_aproximado_solo_el_importe_calculado', () => {
            fixture.componentInstance.estimado = 'con';
            fixture.detectChanges();
            expect(secundario()).toContain('≈');
            expect(principal()).not.toContain('≈');

            fixture.componentInstance.modo = 'con';
            fixture.detectChanges();
            expect(principal()).toContain('≈');
            expect(secundario()).not.toContain('≈');
        });

        it('Sin_importes_muestra_cero_y_no_truena', () => {
            fixture.componentInstance.sin = null as any;
            fixture.componentInstance.con = null as any;
            fixture.detectChanges();
            expect(principal()).toContain('0.00');
        });

        it('El_selector_recuerda_la_eleccion_por_reporte', fakeAsync(() => {
            fixture.componentInstance.clave = 'reporte-x';
            fixture.detectChanges();
            (el().querySelector('[data-testid="iva-con"]') as HTMLButtonElement).click();
            expect(localStorage.getItem('modo-iva:reporte-x')).toBe('con');
            fixture.destroy();

            fixture = TestBed.createComponent(AnfitrionComponent);
            fixture.componentInstance.clave = 'reporte-x';
            fixture.detectChanges();
            flushMicrotasks();
            fixture.detectChanges();
            expect(fixture.componentInstance.modo).toBe('con');
        }));

        it('Si_el_almacenamiento_falla_el_selector_sigue_funcionando', () => {
            spyOn(Storage.prototype, 'getItem').and.throwError('bloqueado');
            spyOn(Storage.prototype, 'setItem').and.throwError('bloqueado');
            fixture.componentInstance.clave = 'reporte-x';
            fixture.detectChanges();
            expect(() => (el().querySelector('[data-testid="iva-con"]') as HTMLButtonElement).click()).not.toThrow();
            expect(fixture.componentInstance.modo).toBe('con');
        });
    });
});
