import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CalendarioComponent } from './calendario.component';
import { CalendarioService } from './calendario.service';

/**
 * Contrato de clases del calendario. Karma no carga Tailwind, así que aquí se vigilan las clases que hacen funcionar el
 * diseño en celular; el diseño real se midió aparte (HTML renderizado + Tailwind + Chrome): la raíz hace scroll por
 * debajo de `sm`, la rejilla (24 × 56 px) hace su propio scroll y a 1400 px el detalle es una columna fija de 372 px.
 */
describe('Calendario: diseño responsivo (contrato de clases)', () => {
    let raiz: HTMLElement;

    beforeEach(async () => {
        localStorage.removeItem('calendarioSeleccionados');
        const servicio = {
            calendarios: () => of([{ id: 'a', nombre: 'Cal', color: '#2596be', rol: 'owner', esPrincipal: true, seleccionado: false }]),
            eventos: () => of([]), crearEvento: () => of(null)
        };
        TestBed.configureTestingModule({
            imports: [CalendarioComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: CalendarioService, useValue: servicio }, { provide: MatDialog, useValue: {} }, { provide: MatSnackBar, useValue: {} }]
        });
        const f = TestBed.createComponent(CalendarioComponent);
        f.detectChanges();
        await f.whenStable();
        f.detectChanges();
        raiz = f.nativeElement.querySelector('[data-testid="calendario-raiz"]');
    });

    afterEach(() => localStorage.removeItem('calendarioSeleccionados'));

    it('la_raiz_hace_scroll_en_celular_y_solo_se_recorta_desde_sm', () => {
        const c = Array.from(raiz.classList);
        expect(c).toContain('overflow-y-auto');
        expect(c).toContain('sm:overflow-hidden');
        expect(c).not.toContain('overflow-hidden');
    });

    it('el_area_de_la_rejilla_tiene_alto_minimo_en_celular', () => {
        const area = raiz.querySelector('calendario-rejilla')!.parentElement!;
        expect(Array.from(area.classList)).toContain('min-h-[360px]');
        expect(Array.from(area.classList)).toContain('sm:min-h-0');
    });

    it('lateral_y_detalle_fijos_solo_desde_lg', () => {
        const asides = Array.from(raiz.querySelectorAll(':scope > div > aside'));
        expect(asides.length).toBe(2);
        for (const a of asides) {
            expect(Array.from(a.classList)).toContain('hidden');
            expect(Array.from(a.classList)).toContain('lg:block');
        }
    });
});
