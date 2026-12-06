import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { CalendarioLateralComponent } from './calendario-lateral.component';
import { CalendarioGoogle } from '../calendario.service';

const cal = (id: string, rol: string, nombre = id): CalendarioGoogle => ({ id, nombre, color: '#2596be', rol, esPrincipal: false, seleccionado: true });

describe('CalendarioLateralComponent', () => {
    let f: ComponentFixture<CalendarioLateralComponent>;
    let el: HTMLElement;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [CalendarioLateralComponent, MatIconTestingModule] });
        f = TestBed.createComponent(CalendarioLateralComponent);
        f.componentInstance.calendarios = [cal('a', 'owner', 'Ingeniería'), cal('b', 'reader', 'Guardias'), cal('c', 'writer', 'Obra')];
        f.componentInstance.semana = new Date(2026, 11, 7);
        f.componentInstance.conteos = { a: 4, b: 2 };
        f.detectChanges();
        el = f.nativeElement;
    });

    it('pinta_mis_calendarios_y_del_equipo_por_rol', () => {
        const mis = Array.from(el.querySelectorAll('[data-testid="seccion-mis"] [data-testid="calendario"]')).map(x => x.textContent);
        const eq = Array.from(el.querySelectorAll('[data-testid="seccion-equipo"] [data-testid="calendario"]')).map(x => x.textContent);
        expect(mis.length).toBe(1);
        expect(mis[0]).toContain('Ingeniería');
        expect(mis[0]).toContain('4');
        expect(eq.length).toBe(2);
    });

    it('alternar_emite_el_calendario_al_marcar', () => {
        const emitido: CalendarioGoogle[] = [];
        f.componentInstance.alternar.subscribe(c => emitido.push(c));
        (el.querySelector('[data-testid="seccion-mis"] input[type="checkbox"]') as HTMLInputElement).click();
        expect(emitido.map(c => c.id)).toEqual(['a']);
    });

    it('clic_en_un_dia_del_mini_mes_emite_irA_con_esa_fecha', () => {
        const fechas: Date[] = [];
        f.componentInstance.irA.subscribe(d => fechas.push(d));
        const dia9 = Array.from(el.querySelectorAll('[data-testid="mini-dia"]')).find(x => x.textContent?.trim() === '9' && !x.className.includes('fuera-del-mes')) as HTMLElement;
        dia9.click();
        expect(fechas.length).toBe(1);
        expect([fechas[0].getFullYear(), fechas[0].getMonth(), fechas[0].getDate()]).toEqual([2026, 11, 9]);
    });

    it('marca_los_dias_de_la_semana_visible', () => {
        const enSemana = Array.from(el.querySelectorAll('[data-testid="mini-dia"].en-semana')).map(x => x.textContent?.trim());
        expect(enSemana).toEqual(['7', '8', '9', '10', '11', '12', '13']);
    });

    it('el_boton_nuevo_emite', () => {
        let n = 0;
        f.componentInstance.nuevo.subscribe(() => n++);
        (el.querySelector('[data-testid="btn-nuevo"]') as HTMLButtonElement).click();
        expect(n).toBe(1);
    });
});
