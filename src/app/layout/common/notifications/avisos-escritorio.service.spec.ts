import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { AvisosEscritorioService } from './avisos-escritorio.service';
import { Notification } from './notifications.types';

const CLAVE = 'notificacionesAvisadas';

function noti(id: string, cambios: Partial<Notification> = {}): Notification {
    return { id, title: `Título ${id}`, description: `Mensaje ${id}`, time: '2026-12-04T10:00:00Z', read: false, view: true, link: `/crm/pedidos/${id}`, ...cambios };
}

describe('AvisosEscritorioService (sonido y aviso de Windows)', () => {
    let servicio: AvisosEscritorioService;
    let router: jasmine.SpyObj<Router>;
    let sonar: jasmine.Spy;
    let avisos: any[];
    let permiso: string;
    let snackBar: jasmine.SpyObj<MatSnackBar>;
    let accion: Subject<void>;
    const original = Object.getOwnPropertyDescriptor(window, 'Notification');

    beforeEach(() => {
        localStorage.removeItem(CLAVE);
        localStorage.removeItem('notificacionesSonido');
        sessionStorage.removeItem('avisosWindowsInvitado');
        avisos = [];
        permiso = 'granted';
        class AvisoFalso {
            static get permission() { return permiso; }
            static requestPermission = jasmine.createSpy('requestPermission').and.callFake(async () => (permiso = 'granted'));
            onclick: (() => void) | null = null;
            close = jasmine.createSpy('close');
            constructor(public titulo: string, public opciones: any) { avisos.push(this); }
        }
        Object.defineProperty(window, 'Notification', { value: AvisoFalso, configurable: true, writable: true });

        router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
        accion = new Subject<void>();
        snackBar = jasmine.createSpyObj<MatSnackBar>('MatSnackBar', ['open']);
        snackBar.open.and.returnValue({ onAction: () => accion.asObservable() } as any);
        TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }, { provide: MatSnackBar, useValue: snackBar }] });
        servicio = TestBed.inject(AvisosEscritorioService);
        sonar = spyOn(servicio as any, 'sonar');
    });

    afterEach(() => {
        localStorage.removeItem(CLAVE);
        localStorage.removeItem('notificacionesSonido');
        sessionStorage.removeItem('avisosWindowsInvitado');
        if (original) Object.defineProperty(window, 'Notification', original);
    });

    it('La_primera_revision_en_este_navegador_solo_registra_y_no_suena_por_lo_viejo', async () => {
        await servicio.avisar([noti('1')], true);
        expect(sonar).not.toHaveBeenCalled();
        expect(avisos.length).toBe(0);

        await servicio.avisar([noti('1'), noti('2')], true);
        expect(sonar).toHaveBeenCalledTimes(1);
        expect(avisos.length).toBe(1);
        expect(avisos[0].titulo).toBe('Título 2');
        expect(avisos[0].opciones.body).toBe('Mensaje 2');
        expect(avisos[0].opciones.silent).toBeTrue();
    });

    it('Si_la_primera_revision_no_trae_nada_la_siguiente_nueva_si_suena', async () => {
        await servicio.avisar([], true);
        await servicio.avisar([noti('7')], true);
        expect(sonar).toHaveBeenCalledTimes(1);
    });

    it('Lo_que_llega_por_el_hub_suena_aunque_sea_lo_primero_y_solo_una_vez', async () => {
        await servicio.avisar([noti('chat-1')]);
        await servicio.avisar([noti('chat-1')]);
        expect(sonar).toHaveBeenCalledTimes(1);
        expect(avisos.length).toBe(1);
    });

    it('Las_leidas_no_suenan', async () => {
        await servicio.avisar([noti('3', { read: true })]);
        expect(sonar).not.toHaveBeenCalled();
    });

    it('Varias_a_la_vez_suenan_una_vez_y_van_en_un_solo_aviso_de_Windows', async () => {
        localStorage.setItem(CLAVE, '[]');
        await servicio.avisar([noti('4'), noti('5'), noti('6'), noti('8')], true);
        expect(sonar).toHaveBeenCalledTimes(1);
        expect(avisos.length).toBe(1);
        expect(avisos[0].titulo).toBe('Tienes 4 notificaciones nuevas');
        expect(avisos[0].opciones.body).toBe('Título 4\nTítulo 5\nTítulo 6');
    });

    it('Al_pulsar_el_aviso_de_Windows_abre_la_pantalla_de_la_notificacion', async () => {
        spyOn(window, 'focus');
        await servicio.avisar([noti('9')]);
        avisos[0].onclick();
        expect(router.navigateByUrl).toHaveBeenCalledWith('/crm/pedidos/9');
        expect(avisos[0].close).toHaveBeenCalled();
    });

    it('Sin_permiso_de_Windows_solo_suena', async () => {
        permiso = 'denied';
        await servicio.avisar([noti('10')]);
        expect(sonar).toHaveBeenCalledTimes(1);
        expect(avisos.length).toBe(0);
    });

    it('Activar_pide_el_permiso_del_navegador_y_si_ya_se_decidio_no_vuelve_a_preguntar', async () => {
        permiso = 'default';
        expect(servicio.permiso).toBe('default');
        expect(await servicio.pedirPermiso()).toBe('granted');
        expect(await servicio.pedirPermiso()).toBe('granted');
        expect((window.Notification as any).requestPermission).toHaveBeenCalledTimes(1);
    });

    it('Hay_tres_sonidos_el_elegido_se_guarda_y_suena_para_oirlo', () => {
        expect(servicio.sonido).toBe('campanita');
        servicio.elegirSonido('gota');
        expect(servicio.sonido).toBe('gota');
        expect(sonar).toHaveBeenCalledWith('gota');
        localStorage.setItem('notificacionesSonido', 'inventado');
        expect(servicio.sonido).toBe('campanita');
    });

    it('Los_tres_sonidos_se_pueden_tocar_sin_errores', () => {
        sonar.and.callThrough();
        for (const s of ['campanita', 'gota', 'tres-tonos'] as const) expect(() => (servicio as any).sonar(s)).not.toThrow();
    });

    it('Los_tres_sonidos_suenan_fuerte_sin_saturarse', async () => {
        sonar.and.callThrough();
        for (const s of ['campanita', 'gota', 'tres-tonos'] as const) {
            const ctx = new OfflineAudioContext(1, 44100 * 2, 44100);
            (servicio as any).audio = ctx;
            (servicio as any).sonar(s);
            const datos = (await ctx.startRendering()).getChannelData(0);
            let pico = 0;
            for (const v of datos) pico = Math.max(pico, Math.abs(v));
            expect(pico).withContext(s).toBeGreaterThan(0.4); // antes rondaba 0.18
            expect(pico).withContext(s).toBeLessThanOrEqual(1);
        }
    });

    it('Probar_suena_y_manda_un_aviso_de_prueba_a_Windows', () => {
        expect(servicio.probar()).toBeTrue();
        expect(sonar).toHaveBeenCalled();
        expect(avisos[0].titulo).toBe('Así se verán tus avisos');
        permiso = 'denied';
        expect(servicio.probar()).toBeFalse();
    });

    it('El_aviso_de_Windows_va_sin_etiquetas_HTML', async () => {
        await servicio.avisar([noti('11', { title: '<b>Pedido</b> PED-1', description: 'Falta <i>tu</i>  revisión' })]);
        expect(avisos[0].titulo).toBe('Pedido PED-1');
        expect(avisos[0].opciones.body).toBe('Falta tu revisión');
    });

    it('Sin_permiso_decidido_lo_ofrece_una_vez_por_sesion_y_el_boton_lo_pide', async () => {
        permiso = 'default';
        servicio.invitarAActivar();
        servicio.invitarAActivar();
        expect(snackBar.open).toHaveBeenCalledTimes(1);
        expect(snackBar.open.calls.mostRecent().args[1]).toBe('Activar');

        accion.next();
        await Promise.resolve();
        await Promise.resolve();
        expect((window.Notification as any).requestPermission).toHaveBeenCalled();
    });

    it('Con_el_permiso_ya_decidido_no_molesta', () => {
        permiso = 'denied';
        servicio.invitarAActivar();
        expect(snackBar.open).not.toHaveBeenCalled();
    });
});
