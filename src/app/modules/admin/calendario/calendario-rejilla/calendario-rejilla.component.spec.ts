import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CalendarioRejillaComponent } from './calendario-rejilla.component';
import { EventoGoogle } from '../calendario.service';
import { tiraDeSemana } from '../calendario.utils';

const ev = (id: string, inicio: string, fin: string, extra: Partial<EventoGoogle> = {}): EventoGoogle => ({
    id, calendarioId: 'c1', titulo: 'Evento ' + id, inicio, fin, esTodoElDia: false, ubicacion: null, enlace: null, color: '#2596be', ...extra
});

describe('CalendarioRejillaComponent', () => {
    let f: ComponentFixture<CalendarioRejillaComponent>;
    let el: HTMLElement;
    const semana = tiraDeSemana(new Date(2026, 11, 9)); // 7–13 dic 2026

    const montar = (eventos: EventoGoogle[], dias = semana, ahora = new Date(2026, 11, 9, 10, 40)) => {
        f = TestBed.createComponent(CalendarioRejillaComponent);
        f.componentInstance.dias = dias;
        f.componentInstance.eventos = eventos;
        f.componentInstance.ahora = ahora;
        f.detectChanges();
        el = f.nativeElement;
    };
    beforeEach(() => TestBed.configureTestingModule({ imports: [CalendarioRejillaComponent] }));

    it('pinta_el_evento_en_la_columna_de_su_dia_con_top_y_height', () => {
        montar([ev('a', '2026-12-09T10:00:00', '2026-12-09T11:00:00')]);
        const e = el.querySelector('[data-testid="columna-2026-12-09"] [data-testid="evento-a"]') as HTMLElement;
        expect(e).not.toBeNull();
        expect(e.style.top).toBe('560px');
        expect(e.style.height).toBe('56px');
        expect(el.querySelectorAll('[data-testid="evento-a"]').length).toBe(1);
    });

    it('evento_que_cruza_medianoche_aparece_en_ambos_dias', () => {
        montar([ev('n', '2026-12-09T22:00:00', '2026-12-10T02:00:00')]);
        expect(el.querySelector('[data-testid="columna-2026-12-09"] [data-testid="evento-n"]')).not.toBeNull();
        expect(el.querySelector('[data-testid="columna-2026-12-10"] [data-testid="evento-n"]')).not.toBeNull();
    });

    it('banda_de_todo_el_dia_abarca_sus_columnas', () => {
        montar([ev('t', '2026-12-09T00:00:00', '2026-12-12T00:00:00', { esTodoElDia: true })]);
        const b = el.querySelector('[data-testid="banda-t"]') as HTMLElement;
        expect(b).not.toBeNull();
        expect(b.style.gridColumn.replace(/\s/g, '')).toBe('4/span3'); // columna 0 = horas, miércoles = 4
    });

    it('clic_en_evento_emite_elegir_y_marca_seleccionado', () => {
        montar([ev('a', '2026-12-09T10:00:00', '2026-12-09T11:00:00')]);
        const elegidos: EventoGoogle[] = [];
        f.componentInstance.elegir.subscribe(x => elegidos.push(x));
        (el.querySelector('[data-testid="evento-a"]') as HTMLElement).click();
        expect(elegidos.map(x => x.id)).toEqual(['a']);

        f.componentInstance.seleccionadoId = 'a';
        f.componentInstance.ngOnChanges();
        f.detectChanges();
        expect(el.querySelector('[data-testid="evento-a"]')!.classList).toContain('seleccionado');
    });

    it('linea_de_ahora_solo_en_hoy', () => {
        montar([]);
        const lineas = el.querySelectorAll('[data-testid="linea-ahora"]');
        expect(lineas.length).toBe(1);
        expect(el.querySelector('[data-testid="columna-2026-12-09"] [data-testid="linea-ahora"]')).not.toBeNull();
        expect(parseFloat((lineas[0] as HTMLElement).style.top)).toBeCloseTo((10 * 60 + 40) / 60 * 56, 1);
    });

    it('con_un_solo_dia_pinta_una_columna', () => {
        montar([ev('a', '2026-12-09T10:00:00', '2026-12-09T11:00:00')], [new Date(2026, 11, 9)]);
        expect(el.querySelectorAll('[data-testid^="columna-"]').length).toBe(1);
    });

    it('clic_en_el_hueco_emite_crearEn_redondeado_a_30_min', () => {
        montar([]);
        const fechas: Date[] = [];
        f.componentInstance.crearEn.subscribe(d => fechas.push(d));
        f.componentInstance.clicColumna(new Date(2026, 11, 9), 10 * 56 + 20); // 10:21 → 10:00
        f.componentInstance.clicColumna(new Date(2026, 11, 9), 10.5 * 56 + 5); // 10:31 → 10:30
        expect(fechas.map(d => d.getHours() * 60 + d.getMinutes())).toEqual([600, 630]);
    });
});
