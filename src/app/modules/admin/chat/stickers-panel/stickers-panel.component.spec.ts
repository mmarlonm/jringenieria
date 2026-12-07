import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { of } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatApiService } from '../chat-api.service';
import { ChatStickers } from '../chat.types';
import { STICKERS_BASE } from '../stickers-base';
import { StickersPanelComponent } from './stickers-panel.component';

describe('StickersPanelComponent', () => {
    let f: ComponentFixture<StickersPanelComponent>;
    let api: jasmine.SpyObj<ChatApiService>;
    let emitidos: any[];

    function crear(datos: ChatStickers): void {
        api = jasmine.createSpyObj<ChatApiService>('ChatApiService', ['stickers', 'imagenSticker', 'subirSticker', 'quitarSticker']);
        api.stickers.and.returnValue(of(datos));
        api.imagenSticker.and.returnValue(of(new Blob(['x'], { type: 'image/gif' })));
        TestBed.configureTestingModule({
            imports: [StickersPanelComponent, MatIconTestingModule],
            providers: [{ provide: ChatApiService, useValue: api }]
        });
        f = TestBed.createComponent(StickersPanelComponent);
        emitidos = [];
        f.componentInstance.elegir.subscribe((e) => emitidos.push(e));
        f.detectChanges();
    }

    const q = (id: string) => f.nativeElement.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const clic = (id: string) => { q(id)!.click(); f.detectChanges(); };
    const sticker = (id: number, esPaquete: boolean) => ({ id, nombre: `s${id}.gif`, tipo: 'image/gif', esPaquete });

    it('muestra_los_base_y_los_del_paquete', () => {
        crear({ paquete: [sticker(5, true)], mios: [], puedoEditarPaquete: false });
        expect(f.nativeElement.querySelectorAll('[data-testid^="sticker-base-"]').length).toBe(STICKERS_BASE.length);
        expect((q('sticker-base-listo')!.querySelector('img') as HTMLImageElement).getAttribute('src')).toBe('assets/stickers/listo.svg');
        expect(q('sticker-5')).not.toBeNull();
        expect(api.imagenSticker).toHaveBeenCalledWith(5);
    });

    it('clic_en_base_emite_base', () => {
        crear({ paquete: [], mios: [], puedoEditarPaquete: false });
        clic('sticker-base-ok');
        expect(emitidos).toEqual([{ base: 'ok' }]);
    });

    it('clic_en_subido_emite_stickerId', () => {
        crear({ paquete: [], mios: [sticker(7, false)], puedoEditarPaquete: false });
        clic('pestana-mios');
        clic('sticker-7');
        expect(emitidos).toEqual([{ stickerId: 7 }]);
    });

    it('subir_al_paquete_solo_para_admin', () => {
        crear({ paquete: [], mios: [], puedoEditarPaquete: false });
        expect(q('stickers-subir')).toBeNull();
        clic('pestana-mios');
        expect(q('stickers-subir')).not.toBeNull();
        TestBed.resetTestingModule();
        crear({ paquete: [], mios: [], puedoEditarPaquete: true });
        expect(q('stickers-subir')!.textContent).toContain('Subir al Paquete JR');
    });

    it('mis_stickers_vacio_invita', () => {
        crear({ paquete: [], mios: [], puedoEditarPaquete: false });
        clic('pestana-mios');
        expect(q('stickers-vacio')!.textContent).toContain('Guarda una imagen del chat o sube la tuya.');
    });

    it('subir_agrega_el_sticker_a_la_pestana', () => {
        crear({ paquete: [], mios: [], puedoEditarPaquete: false });
        clic('pestana-mios');
        api.subirSticker.and.returnValue(of(sticker(9, false)));
        const archivo = new File(['GIF89a'], 'risa.gif', { type: 'image/gif' });
        f.componentInstance.subir({ target: { files: [archivo], value: 'x' } } as any);
        f.detectChanges();
        expect(api.subirSticker).toHaveBeenCalledWith(archivo, false);
        expect(q('sticker-9')).not.toBeNull();
    });

    it('quitar_pide_confirmacion_y_llama_al_api', async () => {
        crear({ paquete: [], mios: [sticker(7, false)], puedoEditarPaquete: false });
        clic('pestana-mios');
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
        api.quitarSticker.and.returnValue(of(undefined));
        q('stickers-quitar-7')!.click();
        await f.whenStable();
        f.detectChanges();
        expect(Swal.fire).toHaveBeenCalled();
        expect(api.quitarSticker).toHaveBeenCalledWith(7);
        expect(q('sticker-7')).toBeNull();
    });

    it('en_el_paquete_solo_el_admin_puede_quitar_y_nunca_los_base', () => {
        crear({ paquete: [sticker(5, true)], mios: [], puedoEditarPaquete: false });
        expect(q('stickers-quitar-5')).toBeNull();
        expect(f.nativeElement.querySelector('[data-testid^="stickers-quitar-base"]')).toBeNull();
        TestBed.resetTestingModule();
        crear({ paquete: [sticker(5, true)], mios: [], puedoEditarPaquete: true });
        expect(q('stickers-quitar-5')).not.toBeNull();
    });

    it('cierra_y_abre_sin_volver_a_bajar_las_imagenes', () => {
        crear({ paquete: [sticker(5, true)], mios: [], puedoEditarPaquete: false });
        const revocar = spyOn(URL, 'revokeObjectURL');
        f.destroy();
        f = TestBed.createComponent(StickersPanelComponent);
        f.detectChanges();
        expect(api.imagenSticker).toHaveBeenCalledTimes(1);
        expect(revocar).not.toHaveBeenCalled();
        expect((q('sticker-5')!.querySelector('img') as HTMLImageElement)).not.toBeNull();
    });
});
