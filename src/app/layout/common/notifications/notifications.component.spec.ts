import { TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NotificationsComponent } from './notifications.component';
import { NotificationsService } from './notifications.service';
import { AvisosEscritorioService } from './avisos-escritorio.service';

describe('NotificationsComponent: avisos de Windows y sonido', () => {
    let avisos: any; // espía con permiso/sonido como propiedades simples

    function montar(permiso: string) {
        avisos = jasmine.createSpyObj('AvisosEscritorioService', ['pedirPermiso', 'probar', 'elegirSonido']) as any;
        avisos.permiso = permiso;
        avisos.sonido = 'campanita';
        avisos.pedirPermiso.and.resolveTo('granted');
        avisos.probar.and.returnValue(true);
        const notificaciones = jasmine.createSpyObj<NotificationsService>('NotificationsService', ['markAllAsRead'], { notifications$: of([]) });
        TestBed.configureTestingModule({
            imports: [NotificationsComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                provideRouter([]),
                { provide: NotificationsService, useValue: notificaciones },
                { provide: AvisosEscritorioService, useValue: avisos }
            ]
        });
        const fixture = TestBed.createComponent(NotificationsComponent);
        fixture.detectChanges();
        fixture.componentInstance.openPanel();
        fixture.detectChanges();
        const q = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
        return { fixture, c: fixture.componentInstance, q };
    }

    afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((e) => (e.innerHTML = '')));

    it('Sin_permiso_decidido_muestra_Activar_y_al_pulsarlo_lo_pide_y_manda_la_prueba', async () => {
        const { fixture, c, q } = montar('default');
        expect(q('aviso-pedir-permiso')).not.toBeNull();

        q('boton-activar-avisos')!.click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(avisos.pedirPermiso).toHaveBeenCalled();
        expect(avisos.probar).toHaveBeenCalled();
        expect(c.permisoWindows).toBe('granted');
        expect(q('aviso-activos')).not.toBeNull();
        expect(q('ayuda-windows')).not.toBeNull(); // por si Windows lo esconde
    });

    it('Bloqueado_explica_como_permitirlo_desde_el_candado', () => {
        const { q } = montar('denied');
        expect(q('aviso-bloqueados')!.textContent).toContain('candado');
        expect(q('boton-activar-avisos')).toBeNull();
    });

    it('Muestra_los_tres_sonidos_y_elegir_uno_lo_toca_y_lo_marca', () => {
        const { fixture, q } = montar('granted');
        const botones = Array.from(document.querySelectorAll('[data-testid="sonido"]')) as HTMLElement[];
        expect(botones.map((b) => b.textContent!.trim())).toEqual(['Campanita', 'Gota', 'Tres tonos']);
        expect(botones[0].getAttribute('aria-checked')).toBe('true');

        botones[2].click();
        fixture.detectChanges();
        expect(avisos.elegirSonido).toHaveBeenCalledWith('tres-tonos');
        expect(botones[2].getAttribute('aria-checked')).toBe('true');
        expect(q('aviso-activos')).not.toBeNull();
    });
});
