import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CalendarioAgendaComponent } from './calendario-agenda.component';
import { EventoGoogle } from '../calendario.service';
import { tiraDeSemana } from '../calendario.utils';

const ev = (id: string, inicio: string, fin: string): EventoGoogle => ({
    id, calendarioId: 'c1', titulo: 'Evento ' + id, inicio, fin, esTodoElDia: false, ubicacion: 'Sala', enlace: null, color: '#2596be'
});

describe('CalendarioAgendaComponent', () => {
    let f: ComponentFixture<CalendarioAgendaComponent>;
    let el: HTMLElement;
    const dias = tiraDeSemana(new Date(2026, 11, 9));

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [CalendarioAgendaComponent] });
        f = TestBed.createComponent(CalendarioAgendaComponent);
        f.componentInstance.dias = dias;
        f.componentInstance.ahora = new Date(2026, 11, 9, 10, 40);
        f.componentInstance.eventos = [
            ev('a', '2026-12-09T09:00:00', '2026-12-09T10:00:00'),
            ev('b', '2026-12-09T13:00:00', '2026-12-09T14:00:00'),
            ev('c', '2026-12-10T09:00:00', '2026-12-10T10:00:00'),
        ];
        f.detectChanges();
        el = f.nativeElement;
    });

    it('agenda_omite_dias_sin_eventos_y_etiqueta_hoy_y_manana', () => {
        const encabezados = Array.from(el.querySelectorAll('[data-testid^="dia-"]'));
        expect(encabezados.map(x => x.getAttribute('data-testid'))).toEqual(['dia-2026-12-09', 'dia-2026-12-10']);
        expect(encabezados[0].textContent).toContain('Hoy');
        expect(encabezados[1].textContent).toContain('Mañana');
    });

    it('agenda_atenua_los_eventos_que_ya_terminaron', () => {
        expect(el.querySelector('[data-testid="fila-a"]')!.classList).toContain('pasado');
        expect(el.querySelector('[data-testid="fila-b"]')!.classList).not.toContain('pasado');
    });

    it('agenda_emite_elegir_y_marca_el_seleccionado', () => {
        const elegidos: string[] = [];
        f.componentInstance.elegir.subscribe(e => elegidos.push(e.id));
        (el.querySelector('[data-testid="fila-b"]') as HTMLElement).click();
        expect(elegidos).toEqual(['b']);
        f.componentInstance.seleccionadoId = 'b';
        f.componentInstance.ngOnChanges();
        f.detectChanges();
        expect(el.querySelector('[data-testid="fila-b"]')!.classList).toContain('seleccionado');
    });

    it('agenda_sin_eventos_muestra_el_mensaje', () => {
        f.componentRef.setInput('eventos', []);
        f.detectChanges();
        expect(el.querySelector('[data-testid="agenda-vacia"]')).not.toBeNull();
    });
});
