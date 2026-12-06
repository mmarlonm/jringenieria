import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ChatStore } from 'app/modules/admin/chat/chat.store';
import { ChatConversacion } from 'app/modules/admin/chat/chat.types';
import { ChatIaService } from 'app/core/services/chat-ia.service';
import { QuickChatComponent } from './quick-chat.component';

const conv = (id: number, nombre: string, noLeidos = 0): ChatConversacion => ({
    id, nombre, esGrupo: false, noLeidos, silenciado: false, pendientesAbiertos: 0, soyAdmin: false
});

describe('QuickChatComponent', () => {
    let fixture: ComponentFixture<QuickChatComponent>;
    let store: jasmine.SpyObj<ChatStore>;
    let router: jasmine.SpyObj<Router>;
    let total: BehaviorSubject<number>;

    beforeEach(() => {
        total = new BehaviorSubject(5);
        store = jasmine.createSpyObj<ChatStore>('ChatStore',
            ['abrir', 'mostrar', 'mensajes$', 'hayMasAnteriores', 'directo'],
            { conversaciones$: new BehaviorSubject([conv(3, 'Ana Pérez', 2), conv(4, 'Equipo obra', 3)]).asObservable(), noLeidosTotal$: total.asObservable(), yoId: 1 });
        store.mensajes$.and.returnValue(of([]));
        store.hayMasAnteriores.and.returnValue(false);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);
        TestBed.configureTestingModule({
            imports: [QuickChatComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: ChatStore, useValue: store },
                { provide: Router, useValue: router },
                { provide: MatDialog, useValue: jasmine.createSpyObj<MatDialog>('MatDialog', ['open']) },
                { provide: ChatIaService, useValue: jasmine.createSpyObj<ChatIaService>('ChatIaService', ['openChat']) }
            ]
        });
        fixture = TestBed.createComponent(QuickChatComponent);
        fixture.detectChanges();
    });

    const el = () => fixture.nativeElement as HTMLElement;
    const q = (id: string) => el().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

    it('muestra el total de no leídos en la cabecera', () => {
        expect(q('chat-total')?.textContent?.trim()).toBe('5');
        total.next(0);
        fixture.detectChanges();
        expect(q('chat-total')).toBeNull();
    });

    it('cada conversación de la columna lleva su contador', () => {
        expect(q('panel-no-leidos-3')?.textContent?.trim()).toBe('2');
        expect(q('panel-no-leidos-4')?.textContent?.trim()).toBe('3');
        expect(q('panel-conv-3')?.getAttribute('title')).toBe('Ana Pérez');
    });

    it('al cerrar deja de marcar como vista la conversación', () => {
        fixture.componentInstance.open();
        q('panel-conv-3')!.click();
        fixture.detectChanges();
        expect(store.mostrar).toHaveBeenCalledWith(3, true);

        store.mostrar.calls.reset();
        fixture.componentInstance.close();
        fixture.detectChanges();
        expect(store.mostrar).toHaveBeenCalledWith(3, false);
    });

    it('abrir en pantalla completa navega a /chat?c=<id> y cierra el panel', () => {
        fixture.componentInstance.open();
        q('panel-conv-4')!.click();
        fixture.detectChanges();
        q('abrir-completo')!.click();
        expect(router.navigate).toHaveBeenCalledWith(['/chat'], { queryParams: { c: 4 } });
        expect(fixture.componentInstance.opened).toBeFalse();
    });

    it('sin conversación elegida pide seleccionar una', () => {
        fixture.componentInstance.open();
        fixture.detectChanges();
        expect(el().textContent).toContain('Selecciona una conversación');
    });

    it('elegir una conversación con el panel cerrado lo abre', () => {
        q('panel-conv-3')!.click();
        expect(fixture.componentInstance.opened).toBeTrue();
    });
});
