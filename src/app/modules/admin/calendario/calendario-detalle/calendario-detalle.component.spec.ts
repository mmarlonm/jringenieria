import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { CalendarioDetalleComponent } from './calendario-detalle.component';
import { EventoGoogle } from '../calendario.service';

const ev = (id: string, inicio: string, fin: string, extra: Partial<EventoGoogle> = {}): EventoGoogle => ({
    id, calendarioId: 'c1', titulo: 'Puesta en marcha', inicio, fin, esTodoElDia: false, ubicacion: 'Planta Pachuca',
    enlace: 'https://calendar.google.com/x', color: '#2596be', ...extra
});

describe('CalendarioDetalleComponent', () => {
    let f: ComponentFixture<CalendarioDetalleComponent>;
    let el: HTMLElement;
    const montar = (evento: EventoGoogle | null, delDia: EventoGoogle[] = evento ? [evento] : []) => {
        f.componentInstance.evento = evento;
        f.componentInstance.delDia = delDia;
        f.componentInstance.calendarioNombre = 'Ingeniería';
        f.detectChanges();
    };
    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [CalendarioDetalleComponent, MatIconTestingModule] });
        f = TestBed.createComponent(CalendarioDetalleComponent);
        el = f.nativeElement;
    });

    it('detalle_sin_evento_muestra_el_texto_guia', () => {
        montar(null);
        expect(el.querySelector('[data-testid="detalle-vacio"]')!.textContent).toContain('Elige un evento');
    });

    it('detalle_muestra_hora_titulo_calendario_y_lugar', () => {
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00'));
        expect(el.querySelector('[data-testid="detalle-hora"]')!.textContent).toContain('09:00');
        expect(el.querySelector('[data-testid="detalle-hora"]')!.textContent).toContain('11:00');
        expect(el.querySelector('[data-testid="detalle-titulo"]')!.textContent).toContain('Puesta en marcha');
        expect(el.querySelector('[data-testid="detalle-calendario"]')!.textContent).toContain('Ingeniería');
        expect(el.querySelector('[data-testid="detalle-lugar"]')!.textContent).toContain('Planta Pachuca');
    });

    it('detalle_sin_lugar_no_muestra_el_bloque', () => {
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00', { ubicacion: null }));
        expect(el.querySelector('[data-testid="detalle-lugar"]')).toBeNull();
    });

    it('detalle_todo_el_dia_no_muestra_hora_grande', () => {
        montar(ev('t', '2026-12-09T00:00:00', '2026-12-10T00:00:00', { esTodoElDia: true }), []);
        expect(el.querySelector('[data-testid="detalle-hora"]')).toBeNull();
        expect(el.querySelector('[data-testid="detalle-todo-dia"]')).not.toBeNull();
    });

    it('detalle_sin_enlace_deshabilita_abrir_y_copiar', () => {
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00', { enlace: null }));
        expect((el.querySelector('[data-testid="btn-abrir"]') as HTMLButtonElement).disabled).toBeTrue();
        expect((el.querySelector('[data-testid="btn-copiar"]') as HTMLButtonElement).disabled).toBeTrue();
    });

    it('detalle_abrir_usa_window_open_con_noopener', () => {
        const abrir = spyOn(window, 'open');
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00'));
        (el.querySelector('[data-testid="btn-abrir"]') as HTMLButtonElement).click();
        expect(abrir).toHaveBeenCalledWith('https://calendar.google.com/x', '_blank', 'noopener');
    });

    it('detalle_muestra_el_hueco_libre_y_un_segmento_por_evento', () => {
        const a = ev('a', '2026-12-09T08:00:00', '2026-12-09T09:00:00');
        const b = ev('b', '2026-12-09T11:00:00', '2026-12-09T12:00:00');
        montar(b, [a, b]);
        expect(el.querySelectorAll('[data-testid="segmento"]').length).toBe(2);
        expect(el.querySelector('[data-testid="detalle-hueco"]')!.textContent).toContain('09:00');
        expect(el.querySelector('[data-testid="detalle-hueco"]')!.textContent).toContain('11:00');
    });

    it('detalle_sin_hueco_no_muestra_el_aviso_de_libre', () => {
        const lleno = ev('a', '2026-12-09T08:00:00', '2026-12-09T19:00:00');
        montar(lleno, [lleno]);
        expect(el.querySelector('[data-testid="detalle-hueco"]')).toBeNull();
    });

    const gente = [
        { nombre: 'Luis Pérez', correo: 'luis@jr.mx', estatus: 'accepted' },
        { nombre: null, correo: 'beto@jr.mx', estatus: 'declined' },
    ];

    it('detalle_sin_asistentes_ni_descripcion_no_muestra_esos_bloques', () => {
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00'));
        expect(el.querySelector('[data-testid="detalle-descripcion"]')).toBeNull();
        expect(el.querySelector('[data-testid="detalle-personas"]')).toBeNull();
        expect(el.querySelector('[data-testid="detalle-choque"]')).toBeNull();
    });

    it('detalle_muestra_descripcion_y_personas_con_su_estatus', () => {
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00', { descripcion: 'Pruebas de secuencia', asistentes: gente }));
        expect(el.querySelector('[data-testid="detalle-descripcion"]')!.textContent).toContain('Pruebas de secuencia');
        const chips = Array.from(el.querySelectorAll('[data-testid="persona-detalle"]'));
        expect(chips.map(c => c.querySelector('[data-testid="persona-nombre"]')!.textContent!.trim())).toEqual(['Luis Pérez', 'beto@jr.mx']);
        expect(chips.map(c => c.getAttribute('data-estatus'))).toEqual(['accepted', 'declined']);
    });

    it('detalle_muestra_aviso_de_choque_con_nombre', () => {
        const a = ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00', { asistentes: gente });
        const b = ev('b', '2026-12-09T10:00:00', '2026-12-09T11:00:00', { titulo: 'Llamada con proveedor', asistentes: [gente[0]] });
        montar(a, [a, b]);
        const aviso = el.querySelector('[data-testid="detalle-choque"]')!.textContent!;
        expect(aviso).toContain('Luis Pérez');
        expect(aviso).toContain('Llamada con proveedor');
    });

    it('detalle_cerrar_emite', () => {
        let n = 0;
        f.componentInstance.cerrar.subscribe(() => n++);
        montar(ev('a', '2026-12-09T09:00:00', '2026-12-09T11:00:00'));
        (el.querySelector('[data-testid="btn-cerrar"]') as HTMLButtonElement).click();
        expect(n).toBe(1);
    });
});
