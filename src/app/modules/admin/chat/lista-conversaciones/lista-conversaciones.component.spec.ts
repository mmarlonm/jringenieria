import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, of } from 'rxjs';
import { ChatStore } from '../chat.store';
import { ChatConversacion, ChatPendiente } from '../chat.types';
import { ListaConversacionesComponent } from './lista-conversaciones.component';

const conv = (id: number, nombre: string, noLeidos = 0, extra: Partial<ChatConversacion> = {}): ChatConversacion => ({
    id, nombre, esGrupo: false, noLeidos, silenciado: false, pendientesAbiertos: 0, soyAdmin: false,
    ultimoMensaje: 'hola', ultimoMensajeEn: '2026-12-05T15:00:00Z', ...extra
});

describe('ListaConversacionesComponent', () => {
    let fixture: ComponentFixture<ListaConversacionesComponent>;
    let convs: BehaviorSubject<ChatConversacion[]>;
    let mis: BehaviorSubject<ChatPendiente[]>;
    let store: jasmine.SpyObj<ChatStore>;
    let dialog: jasmine.SpyObj<MatDialog>;

    beforeEach(() => {
        convs = new BehaviorSubject([conv(1, 'Ana Pérez', 3), conv(2, 'Beto Ruiz'), conv(3, 'Equipo obra', 0, { esGrupo: true })]);
        mis = new BehaviorSubject<ChatPendiente[]>([]);
        store = jasmine.createSpyObj<ChatStore>('ChatStore', ['cargarMisPendientes', 'directo', 'crearGrupo'], {
            conversaciones$: convs.asObservable(), misPendientes$: mis.asObservable()
        });
        dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        TestBed.configureTestingModule({
            imports: [ListaConversacionesComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }, { provide: MatDialog, useValue: dialog }]
        });
        fixture = TestBed.createComponent(ListaConversacionesComponent);
        fixture.detectChanges();
    });

    const el = () => fixture.nativeElement as HTMLElement;

    it('filtra por nombre y muestra el contador', () => {
        expect(el().querySelectorAll('[data-testid^="conversacion-"]').length).toBe(3);
        expect(el().querySelector('[data-testid="no-leidos-1"]')?.textContent?.trim()).toBe('3');
        expect(el().querySelector('[data-testid="no-leidos-2"]')).toBeNull();

        const buscar = el().querySelector('[data-testid="chat-buscar"]') as HTMLInputElement;
        buscar.value = 'beto';
        buscar.dispatchEvent(new Event('input'));
        fixture.detectChanges();

        const filas = el().querySelectorAll('[data-testid^="conversacion-"]');
        expect(filas.length).toBe(1);
        expect(filas[0].textContent).toContain('Beto Ruiz');
    });

    it('Mis pendientes elige el chat del pendiente', () => {
        mis.next([{ id: 9, chatId: 3, chatNombre: 'Equipo obra', texto: 'Mandar planos', asignadoAId: 1, asignadoANombre: 'Yo', creadoPorId: 2, hecho: false }]);
        let elegido: number | undefined;
        fixture.componentInstance.elegir.subscribe((id) => (elegido = id));

        (el().querySelector('[data-testid="pestana-pendientes"]') as HTMLElement).click();
        fixture.detectChanges();
        expect(store.cargarMisPendientes).toHaveBeenCalled();

        const fila = el().querySelector('[data-testid="mi-pendiente-9"]') as HTMLElement;
        expect(fila.textContent).toContain('Mandar planos');
        fila.click();
        expect(elegido).toBe(3);
    });

    it('elegir una conversación emite su id', () => {
        let elegido: number | undefined;
        fixture.componentInstance.elegir.subscribe((id) => (elegido = id));
        (el().querySelector('[data-testid="conversacion-2"]') as HTMLElement).click();
        expect(elegido).toBe(2);
    });

    it('Nuevo chat abre el diálogo y elige el chat directo', () => {
        dialog.open.and.returnValue({ afterClosed: () => of({ usuarioId: 7 }) } as any);
        store.directo.and.returnValue(of(conv(8, 'Carla')));
        let elegido: number | undefined;
        fixture.componentInstance.elegir.subscribe((id) => (elegido = id));
        (el().querySelector('[data-testid="nuevo-chat"]') as HTMLElement).click();
        expect(dialog.open.calls.mostRecent().args[1]?.data).toEqual({ modo: 'directo' });
        expect(store.directo).toHaveBeenCalledWith(7);
        expect(elegido).toBe(8);
    });
});
