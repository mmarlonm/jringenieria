import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { BehaviorSubject, of } from 'rxjs';
import { ChatStore } from '../chat.store';
import { ChatPageComponent } from './chat-page.component';

describe('ChatPageComponent', () => {
    function crear(query: Record<string, string>) {
        const store = jasmine.createSpyObj<ChatStore>('ChatStore', ['iniciar', 'cargarMiembros', 'miembros$'], { conversaciones$: new BehaviorSubject([]).asObservable() });
        const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
        TestBed.configureTestingModule({
            imports: [ChatPageComponent, MatIconTestingModule],
            providers: [
                { provide: ChatStore, useValue: store },
                { provide: Router, useValue: router },
                { provide: MatDialog, useValue: jasmine.createSpyObj<MatDialog>('MatDialog', ['open']) },
                { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(query)) } }
            ]
        }).overrideComponent(ChatPageComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } });
        const f = TestBed.createComponent(ChatPageComponent);
        f.detectChanges();
        return { f, router, store };
    }

    it('?c=4&p=1 abre la conversación 4 con Pendientes', () => {
        const { f } = crear({ c: '4', p: '1' });
        expect(f.componentInstance.chatId).toBe(4);
        expect(f.componentInstance.pestana).toBe('pendientes');
        const conv = f.debugElement.nativeElement.querySelector('app-chat-conversacion');
        expect(conv.chatId).toBe(4);
    });

    it('sin parámetros muestra «Selecciona una conversación»', () => {
        const { f } = crear({});
        expect(f.componentInstance.chatId).toBeUndefined();
        expect(f.nativeElement.textContent).toContain('Selecciona una conversación');
    });

    it('?p=1 deja visible el panel con Pendientes', () => {
        const { f } = crear({ c: '4', p: '1' });
        expect(f.nativeElement.querySelector('app-chat-panel-detalle').pestana).toBe('pendientes');
    });

    it('marcar pendiente pide los miembros de la conversación abierta', () => {
        const { f, store } = crear({ c: '4' });
        store.miembros$.and.returnValue(of([]));
        f.componentInstance.marcar({ id: 1 } as any);
        expect(store.cargarMiembros).toHaveBeenCalledWith(4);
    });

    it('elegir una conversación pone ?c= en la dirección', () => {
        const { f, router } = crear({});
        f.componentInstance.elegir(7);
        expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { c: 7, p: null }, queryParamsHandling: 'merge' }));
    });
});
