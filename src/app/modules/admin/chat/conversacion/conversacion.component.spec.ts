import { SimpleChange } from '@angular/core';
import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { BehaviorSubject, of } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatApiService } from '../chat-api.service';
import { ChatStore } from '../chat.store';
import { StickersPanelComponent } from '../stickers-panel/stickers-panel.component';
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
        store = jasmine.createSpyObj<ChatStore>('ChatStore', ['abrir', 'mostrar', 'enviar', 'enviarArchivo', 'descargar', 'cargarAnteriores', 'hayMasAnteriores', 'mensajes$', 'enviarSticker', 'guardarSticker']);
        store.descargar.and.returnValue(of(new Blob(['x'], { type: 'image/gif' })));
        const api = jasmine.createSpyObj<ChatApiService>('ChatApiService', ['stickers', 'imagenSticker']);
        api.stickers.and.returnValue(of({ paquete: [], mios: [], puedoEditarPaquete: false }));
        store.mensajes$.and.callFake(() => lista.asObservable());
        store.hayMasAnteriores.and.returnValue(false);
        store.enviar.and.returnValue(of(msg(99, '2026-12-05T16:00:00Z')));
        TestBed.configureTestingModule({
            imports: [ConversacionComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }, { provide: ChatApiService, useValue: api }]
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

    // ── Stickers ─────────────────────────────────────────────────────

    const panel = () => el().querySelector('[data-testid="stickers-panel"]');
    const abrirPanel = () => { (el().querySelector('[data-testid="chat-stickers"]') as HTMLButtonElement).click(); fixture.detectChanges(); };

    it('boton_stickers_abre_el_panel_y_Escape_lo_cierra', () => {
        expect(panel()).toBeNull();
        abrirPanel();
        expect(panel()).not.toBeNull();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        fixture.detectChanges();
        expect(panel()).toBeNull();
    });

    it('elegir_un_sticker_lo_envia_y_cierra_el_panel', () => {
        store.enviarSticker.and.returnValue(of(msg(50, '2026-12-07T16:00:00Z', { tipo: 'sticker', contenido: 'base:ok' })));
        abrirPanel();
        fixture.debugElement.query(By.directive(StickersPanelComponent)).componentInstance.elegir.emit({ base: 'ok' });
        fixture.detectChanges();
        expect(store.enviarSticker).toHaveBeenCalledWith(1, { base: 'ok' });
        expect(panel()).toBeNull();
    });

    it('mensaje_sticker_base_se_pinta_sin_globo_con_su_svg', () => {
        lista.next([msg(5, '2026-12-07T16:00:00Z', { tipo: 'sticker', contenido: 'base:listo' })]);
        fixture.detectChanges();
        const m = el().querySelector('[data-testid="mensaje-5"]') as HTMLElement;
        expect(m.querySelector('img')!.getAttribute('src')).toBe('assets/stickers/listo.svg');
        expect(m.className).not.toContain('bg-gray-100');
        expect(m.className).not.toContain('rounded-2xl');
        expect(m.textContent).not.toContain('base:listo');
    });

    it('una_clave_base_invalida_no_arma_ruta', () => {
        lista.next([msg(6, '2026-12-07T16:00:00Z', { tipo: 'sticker', contenido: 'base:../x' })]);
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="mensaje-6"] img')).toBeNull();
    });

    it('mensaje_sticker_subido_pide_su_imagen', () => {
        lista.next([msg(7, '2026-12-07T16:00:00Z', { tipo: 'sticker', contenido: '', archivo: { nombre: 'baile.gif', tamano: 3, tipo: 'image/gif' } })]);
        fixture.detectChanges();
        expect(store.descargar).toHaveBeenCalledWith(7);
        expect(el().querySelector('[data-testid="mensaje-7"] img')).not.toBeNull();
    });

    it('guardar_como_sticker_solo_en_imagenes', () => {
        spyOn(Swal, 'fire').and.resolveTo({} as any);
        store.guardarSticker.and.returnValue(of({ id: 1, nombre: 'a.png', tipo: 'image/png', esPaquete: false }));
        lista.next([
            msg(8, '2026-12-07T16:00:00Z', { tipo: 'archivo', contenido: '', archivo: { nombre: 'a.png', tamano: 3, tipo: 'image/png' } }),
            msg(9, '2026-12-07T16:01:00Z', { tipo: 'archivo', contenido: '', archivo: { nombre: 'p.pdf', tamano: 3, tipo: 'application/pdf' } })
        ]);
        fixture.detectChanges();
        const opcion = () => document.querySelector('[data-testid="guardar-sticker"]') as HTMLButtonElement | null;
        (el().querySelector('[data-testid="menu-mensaje-9"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        expect(opcion()).toBeNull();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        (el().querySelector('[data-testid="menu-mensaje-8"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        opcion()!.click();
        expect(store.guardarSticker).toHaveBeenCalledWith(8);
        expect(Swal.fire).toHaveBeenCalledWith(jasmine.objectContaining({ text: 'Guardado en Mis stickers.' }));
    });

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

    // ── Scroll: quedarse abajo ───────────────────────────────────────

    const muchos = (n: number) => Array.from({ length: n }, (_, k) => msg(k + 1, `2026-12-05T15:${String(k).padStart(2, '0')}:00Z`));
    const imagen = (id: number) => msg(id, '2026-12-05T16:00:00Z', { tipo: 'archivo', contenido: '', archivo: { nombre: 'a.png', tamano: 1, tipo: 'image/png' } });
    function cajaFija(): HTMLElement {
        const b = fixture.componentInstance.lista!.nativeElement;
        b.style.height = '100px';
        b.style.overflowY = 'auto';
        return b;
    }
    function crecerImagen(b: HTMLElement): void {
        fixture.detectChanges();
        const img = b.querySelector('img') as HTMLImageElement;
        img.style.height = '600px';
        img.dispatchEvent(new Event('load'));
    }

    it('al cargar una imagen estando abajo, se queda abajo', () => {
        const b = cajaFija();
        lista.next([...muchos(10), imagen(50)]);
        crecerImagen(b);
        expect(b.scrollTop + b.clientHeight).toBeGreaterThanOrEqual(b.scrollHeight - 1);
    });

    it('si subió a leer, cargar una imagen no lo baja', () => {
        const b = cajaFija();
        lista.next([...muchos(10), imagen(50)]);
        b.scrollTop = 0;
        b.dispatchEvent(new Event('scroll'));
        crecerImagen(b);
        expect(b.scrollTop).toBe(0);
    });
});
