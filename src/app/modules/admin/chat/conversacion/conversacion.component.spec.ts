import { SimpleChange } from '@angular/core';
import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, of } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatStore } from '../chat.store';
import { ChatMensaje } from '../chat.types';
import { ConversacionComponent } from './conversacion.component';

const msg = (id: number, fecha: string, extra: Partial<ChatMensaje> = {}): ChatMensaje => ({
    id, chatId: 1, remitenteId: 2, remitenteNombre: 'Beto', tipo: 'texto', contenido: 'Hola ' + id, fecha, ...extra
});

describe('ConversacionComponent', () => {
    let fixture: ComponentFixture<ConversacionComponent>;
    let lista: BehaviorSubject<ChatMensaje[]>;
    let store: jasmine.SpyObj<ChatStore>;

    function cambiar(chatId: number, anterior?: number) {
        fixture.componentInstance.chatId = chatId;
        fixture.componentInstance.ngOnChanges({ chatId: new SimpleChange(anterior, chatId, anterior === undefined) });
        fixture.detectChanges();
    }

    beforeEach(() => {
        lista = new BehaviorSubject<ChatMensaje[]>([]);
        store = jasmine.createSpyObj<ChatStore>('ChatStore', ['abrir', 'mostrar', 'enviar', 'enviarArchivo', 'descargar', 'cargarAnteriores', 'hayMasAnteriores', 'mensajes$']);
        store.mensajes$.and.callFake(() => lista.asObservable());
        store.hayMasAnteriores.and.returnValue(false);
        store.enviar.and.returnValue(of(msg(99, '2026-12-05T16:00:00Z')));
        TestBed.configureTestingModule({
            imports: [ConversacionComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }]
        });
        fixture = TestBed.createComponent(ConversacionComponent);
        fixture.componentInstance.esGrupo = false;
        cambiar(1);
    });

    const el = () => fixture.nativeElement as HTMLElement;
    const caja = () => el().querySelector('[data-testid="chat-texto"]') as HTMLTextAreaElement;
    const escribir = (t: string) => { caja().value = t; caja().dispatchEvent(new Event('input')); fixture.detectChanges(); };
    const tecla = (shift: boolean) => {
        const e = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: shift, cancelable: true });
        caja().dispatchEvent(e);
        fixture.detectChanges();
        return e;
    };

    it('abre la conversación y la marca como mostrada', () => {
        expect(store.abrir).toHaveBeenCalledWith(1);
        expect(store.mostrar).toHaveBeenCalledWith(1, true);
    });

    it('Enter envía y Shift+Enter no', () => {
        escribir('  Hola equipo  ');
        tecla(true);
        expect(store.enviar).not.toHaveBeenCalled();

        const e = tecla(false);
        expect(e.defaultPrevented).toBeTrue();
        expect(store.enviar).toHaveBeenCalledOnceWith(1, 'Hola equipo');
        expect(caja().value).toBe('');
    });

    it('no envía un mensaje vacío', () => {
        escribir('   ');
        tecla(false);
        expect(store.enviar).not.toHaveBeenCalled();
    });

    it('muestra el texto sin interpretar HTML', () => {
        lista.next([msg(1, '2026-12-05T15:00:00Z', { contenido: '<b>x</b>' })]);
        fixture.detectChanges();
        const burbuja = el().querySelector('[data-testid="mensaje-1"]') as HTMLElement;
        expect(burbuja.textContent).toContain('<b>x</b>');
        expect(burbuja.querySelector('b')).toBeNull();
    });

    it('separador por fecha completa: 5-nov y 5-dic dan dos separadores', () => {
        lista.next([msg(1, '2026-11-05T15:00:00Z'), msg(2, '2026-11-05T16:00:00Z'), msg(3, '2026-12-05T15:00:00Z')]);
        fixture.detectChanges();
        expect(el().querySelectorAll('[data-testid="separador-dia"]').length).toBe(2);
    });

    it('rotula Hoy y Ayer', () => {
        const hoy = new Date();
        const ayer = new Date(hoy.getTime() - 24 * 3600 * 1000);
        lista.next([msg(1, ayer.toISOString()), msg(2, hoy.toISOString())]);
        fixture.detectChanges();
        const textos = Array.from(el().querySelectorAll('[data-testid="separador-dia"]')).map((x) => x.textContent?.trim());
        expect(textos).toEqual(['Ayer', 'Hoy']);
    });

    it('al cambiar de chat deja de mostrar el anterior', () => {
        store.mostrar.calls.reset();
        cambiar(2, 1);
        expect(store.mostrar).toHaveBeenCalledWith(1, false);
        expect(store.mostrar).toHaveBeenCalledWith(2, true);
        expect(store.abrir).toHaveBeenCalledWith(2);
    });

    it('al destruirse deja de mostrar la conversación', () => {
        store.mostrar.calls.reset();
        fixture.destroy();
        expect(store.mostrar).toHaveBeenCalledOnceWith(1, false);
    });

    it('en grupos pone el nombre del remitente cuando cambia', () => {
        fixture.componentInstance.esGrupo = true;
        lista.next([msg(1, '2026-12-05T15:00:00Z'), msg(2, '2026-12-05T15:01:00Z'), msg(3, '2026-12-05T15:02:00Z', { remitenteId: 5, remitenteNombre: 'Caro' })]);
        fixture.detectChanges();
        expect(el().querySelectorAll('[data-testid="remitente"]').length).toBe(2);
    });

    it('Cargar anteriores aparece si hay más y pide la página anterior', () => {
        store.hayMasAnteriores.and.returnValue(true);
        store.cargarAnteriores.and.returnValue(of(5));
        lista.next([msg(10, '2026-12-05T15:00:00Z')]);
        fixture.detectChanges();
        (el().querySelector('[data-testid="cargar-anteriores"]') as HTMLElement).click();
        expect(store.cargarAnteriores).toHaveBeenCalledWith(1);
    });

    it('los mensajes de sistema no ofrecen marcar pendiente', () => {
        lista.next([msg(1, '2026-12-05T15:00:00Z', { tipo: 'sistema', contenido: 'Ana creó el grupo' })]);
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="menu-mensaje-1"]')).toBeNull();
        expect(el().querySelector('[data-testid="mensaje-1"]')?.textContent).toContain('Ana creó el grupo');
    });

    it('al cambiar de chat libera las miniaturas del anterior', () => {
        store.descargar.and.returnValue(of(new Blob(['x'], { type: 'image/png' })));
        const revocar = spyOn(URL, 'revokeObjectURL');
        lista.next([msg(5, '2026-12-05T15:00:00Z', { tipo: 'archivo', contenido: '', archivo: { nombre: 'a.png', tamano: 1, tipo: 'image/png' } })]);
        fixture.detectChanges();
        const anterior = fixture.componentInstance.miniaturas[5];
        expect(anterior).toBeTruthy();
        cambiar(2, 1);
        expect(revocar).toHaveBeenCalledOnceWith(anterior);
        expect(fixture.componentInstance.miniaturas[5]).not.toBe(anterior); // el mock repite la lista: se vuelve a pedir, ya sin la vieja
    });

    it('no sube un archivo de más de 20 MB y avisa antes', () => {
        const fire = spyOn(Swal, 'fire').and.resolveTo({} as any);
        const grande = new File([new Uint8Array(1)], 'grande.bin');
        Object.defineProperty(grande, 'size', { value: 21 * 1024 * 1024 });
        const entrada = { files: [grande], value: 'x' } as unknown as HTMLInputElement;
        fixture.componentInstance.adjuntar({ target: entrada } as unknown as Event);
        expect(store.enviarArchivo).not.toHaveBeenCalled();
        expect(fire).toHaveBeenCalled();
    });

    it('irA resalta el mensaje cargado 2 segundos y avisa si no está', fakeAsync(() => {
        lista.next([msg(1, '2026-12-05T15:00:00Z'), msg(2, '2026-12-05T15:01:00Z')]);
        fixture.detectChanges();
        expect(fixture.componentInstance.irA(2)).toBeTrue();
        expect(fixture.componentInstance.resaltado).toBe(2);
        tick(2000);
        expect(fixture.componentInstance.resaltado).toBeUndefined();
        expect(fixture.componentInstance.irA(999)).toBeFalse();
    }));
});
