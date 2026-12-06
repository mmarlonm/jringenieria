import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { CalendarioComponent } from './calendario.component';
import { CalendarioGoogle, CalendarioService, EventoGoogle } from './calendario.service';
import { inicioSemana } from './calendario.utils';

const cal = (id: string, rol = 'owner', principal = false): CalendarioGoogle => ({ id, nombre: 'Cal ' + id, color: '#2596be', rol, esPrincipal: principal, seleccionado: false });
const hoy = new Date();
const local = (d: Date, h: number, m = 0) => {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(h)}:${p(m)}:00`;
};
const evento = (id: string, d: Date, h: number, dur = 1): EventoGoogle => ({
    id, calendarioId: 'a', titulo: 'Evento ' + id, inicio: local(d, h), fin: local(d, h + dur), esTodoElDia: false, ubicacion: null, enlace: null, color: '#2596be'
});

describe('CalendarioComponent', () => {
    let f: ComponentFixture<CalendarioComponent>;
    let servicio: jasmine.SpyObj<CalendarioService>;
    let dialogo: { open: jasmine.Spy };

    const montar = async (ancho = 1400) => {
        f = TestBed.createComponent(CalendarioComponent);
        spyOn(f.componentInstance, 'anchoVentana').and.returnValue(ancho);
        f.detectChanges();
        await f.whenStable();
        f.detectChanges();
        return f.componentInstance;
    };

    beforeEach(() => {
        localStorage.removeItem('calendarioSeleccionados');
        servicio = jasmine.createSpyObj('CalendarioService', ['calendarios', 'eventos', 'crearEvento']);
        servicio.calendarios.and.returnValue(of([cal('a', 'owner', true), cal('b', 'reader')]));
        servicio.eventos.and.returnValue(of([evento('e1', hoy, 10), evento('e2', hoy, 15)]));
        dialogo = { open: jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(null) }) };
        TestBed.configureTestingModule({
            imports: [CalendarioComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: CalendarioService, useValue: servicio },
                { provide: MatDialog, useValue: dialogo },
                { provide: MatSnackBar, useValue: { open: jasmine.createSpy('open') } },
            ],
        });
    });

    afterEach(() => localStorage.removeItem('calendarioSeleccionados'));

    it('en_celular_arranca_en_dia', async () => {
        expect((await montar(390)).vista).toBe('dia');
    });

    it('en_escritorio_arranca_en_semana', async () => {
        expect((await montar(1400)).vista).toBe('semana');
    });

    it('carga_eventos_de_los_calendarios_seleccionados_y_los_pasa_a_la_rejilla', async () => {
        await montar();
        expect(servicio.eventos).toHaveBeenCalled();
        expect(servicio.eventos.calls.mostRecent().args[2]).toEqual(['a']);
        expect(f.nativeElement.querySelectorAll('calendario-rejilla [data-testid^="evento-"]').length).toBe(2);
    });

    it('elegir_un_evento_lo_marca_y_abre_el_detalle', async () => {
        const c = await montar();
        (f.nativeElement.querySelector('[data-testid="evento-e2"]') as HTMLElement).click();
        f.detectChanges();
        expect(c.eventoElegido?.id).toBe('e2');
        expect(c.detalleAbierto).toBeTrue();
        expect(f.nativeElement.querySelector('[data-testid="panel-detalle"] [data-testid="detalle-titulo"]')!.textContent).toContain('Evento e2');
    });

    it('sin_eleccion_el_detalle_muestra_el_primer_evento_de_hoy', async () => {
        const c = await montar();
        expect(c.eventoElegido?.id).toBe('e1');
        expect(c.detalleAbierto).toBeFalse(); // la hoja del celular no se abre sola
    });

    it('sin_calendarios_seleccionados_muestra_el_mensaje_y_no_pide_eventos', async () => {
        localStorage.setItem('calendarioSeleccionados', '[]');
        await montar();
        expect(servicio.eventos).not.toHaveBeenCalled();
        expect(f.nativeElement.querySelector('[data-testid="sin-calendarios"]')).not.toBeNull();
    });

    it('error_409_muestra_el_mensaje_de_conexion', async () => {
        servicio.calendarios.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'Conecta tu cuenta de Google.' } })));
        await montar();
        expect(f.nativeElement.querySelector('[data-testid="calendario-error"]')!.textContent).toContain('Conecta tu cuenta de Google.');
        expect(f.nativeElement.querySelector('[data-testid="btn-reintentar"]')).toBeNull();
    });

    it('error_generico_ofrece_reintentar_y_reintenta', async () => {
        servicio.calendarios.and.returnValues(throwError(() => new HttpErrorResponse({ status: 500 })), of([cal('a', 'owner', true)]));
        const c = await montar();
        expect(f.nativeElement.querySelector('[data-testid="calendario-error"]')!.textContent).toContain('No se pudo cargar');
        (f.nativeElement.querySelector('[data-testid="btn-reintentar"]') as HTMLElement).click();
        f.detectChanges();
        expect(c.error).toBe('');
        expect(servicio.calendarios).toHaveBeenCalledTimes(2);
    });

    it('alternar_calendario_guarda_la_seleccion_y_recarga', async () => {
        const c = await montar();
        servicio.eventos.calls.reset();
        c.alternarCalendario(c.calendarios.find(x => x.id === 'b')!);
        expect(JSON.parse(localStorage.getItem('calendarioSeleccionados')!).sort()).toEqual(['a', 'b']);
        expect(servicio.eventos).toHaveBeenCalledTimes(1);
    });

    it('crearEn_abre_el_dialogo_con_esa_fecha_y_hora', async () => {
        const c = await montar();
        const fecha = new Date(2026, 11, 9, 10, 30);
        c.crearEn(fecha);
        const data = dialogo.open.calls.mostRecent().args[1].data;
        expect(data.fechaInicio.getTime()).toBe(fecha.getTime());
    });

    it('el_filtro_de_personas_oculta_solo_eventos_cuyos_asistentes_estan_todos_ocultos', async () => {
        const luis = { nombre: 'Luis', correo: 'luis@jr.mx', estatus: 'accepted' };
        const beto = { nombre: 'Beto', correo: 'beto@jr.mx', estatus: 'accepted' };
        servicio.eventos.and.returnValue(of([
            { ...evento('solo-luis', hoy, 9), asistentes: [luis] },
            { ...evento('luis-y-beto', hoy, 11), asistentes: [luis, beto] },
            { ...evento('sin-gente', hoy, 13) },
        ]));
        const c = await montar();
        expect(c.personas.map(p => p.correo)).toEqual(['beto@jr.mx', 'luis@jr.mx']);
        c.alternarPersona('luis@jr.mx');
        expect(c.eventosVisibles.map(e => e.id)).toEqual(['luis-y-beto', 'sin-gente']);
        c.alternarPersona('beto@jr.mx');
        expect(c.eventosVisibles.map(e => e.id)).toEqual(['sin-gente']);
        c.alternarPersona('luis@jr.mx'); // vuelve a mostrar a Luis
        expect(c.eventosVisibles.map(e => e.id)).toEqual(['solo-luis', 'luis-y-beto', 'sin-gente']);
    });

    it('cambiar_de_vista_a_agenda_muestra_la_lista', async () => {
        const c = await montar();
        c.cambiarVista('agenda');
        f.detectChanges();
        expect(f.nativeElement.querySelector('calendario-agenda')).not.toBeNull();
        expect(f.nativeElement.querySelector('calendario-rejilla')).toBeNull();
    });

    it('en_vista_dia_las_flechas_mueven_un_dia_y_recargan_si_cambia_la_semana', async () => {
        const c = await montar(390);
        const lunes = inicioSemana(new Date());
        c.irA(lunes); // lunes de esta semana
        servicio.eventos.calls.reset();
        c.mover(-1); // domingo anterior → otra semana
        expect(servicio.eventos).toHaveBeenCalledTimes(1);
        c.mover(1);
        expect(c.diaActual.getDate()).toBe(lunes.getDate());
    });
});
