import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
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
    const original = Object.getOwnPropertyDescriptor(window, 'Notification');

    beforeEach(() => {
        localStorage.removeItem(CLAVE);
        avisos = [];
        permiso = 'granted';
        class AvisoFalso {
            static get permission() { return permiso; }
            static requestPermission = jasmine.createSpy('requestPermission').and.resolveTo('granted');
            onclick: (() => void) | null = null;
            close = jasmine.createSpy('close');
            constructor(public titulo: string, public opciones: any) { avisos.push(this); }
        }
        Object.defineProperty(window, 'Notification', { value: AvisoFalso, configurable: true, writable: true });

        router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
        TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
        servicio = TestBed.inject(AvisosEscritorioService);
        sonar = spyOn(servicio as any, 'sonar');
    });

    afterEach(() => {
        localStorage.removeItem(CLAVE);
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

    it('El_primer_clic_pide_permiso_si_aun_no_se_ha_decidido', () => {
        permiso = 'default';
        servicio.habilitar();
        expect((window.Notification as any).requestPermission).toHaveBeenCalled();
    });
});
