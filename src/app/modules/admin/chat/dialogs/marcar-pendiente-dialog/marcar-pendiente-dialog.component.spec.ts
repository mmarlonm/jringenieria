import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, of } from 'rxjs';
import { ChatStore } from '../../chat.store';
import { ChatMensaje, ChatMiembro } from '../../chat.types';
import { abrirMarcarPendiente, MarcarPendienteData, MarcarPendienteDialogComponent } from './marcar-pendiente-dialog.component';

const mensaje = (extra: Partial<ChatMensaje> = {}): ChatMensaje => ({
    id: 7, chatId: 1, remitenteId: 2, remitenteNombre: 'Beto', tipo: 'texto', contenido: 'Mandar los planos', fecha: '2026-12-05T15:00:00Z', ...extra
});
const miembros: ChatMiembro[] = [{ usuarioId: 5, nombre: 'Yo', esAdmin: true }, { usuarioId: 2, nombre: 'Beto', esAdmin: false }];

describe('MarcarPendienteDialogComponent', () => {
    let ref: jasmine.SpyObj<MatDialogRef<MarcarPendienteDialogComponent>>;
    let store: jasmine.SpyObj<ChatStore>;

    function crear(data: MarcarPendienteData): ComponentFixture<MarcarPendienteDialogComponent> {
        ref = jasmine.createSpyObj('MatDialogRef', ['close']);
        store = jasmine.createSpyObj<ChatStore>('ChatStore', ['crearPendiente']);
        TestBed.configureTestingModule({
            imports: [MarcarPendienteDialogComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }, { provide: MatDialogRef, useValue: ref }, { provide: MAT_DIALOG_DATA, useValue: data }]
        });
        const f = TestBed.createComponent(MarcarPendienteDialogComponent);
        f.detectChanges();
        return f;
    }

    it('precarga el texto del mensaje y exige texto y asignado', () => {
        const f = crear({ chatId: 1, mensaje: mensaje(), miembros });
        const c = f.componentInstance;
        expect(c.texto).toBe('Mandar los planos');
        expect(c.valido).toBeFalse(); // falta asignar
        c.asignadoAId = 2;
        expect(c.valido).toBeTrue();
        c.texto = '   ';
        expect(c.valido).toBeFalse();
    });

    it('con un archivo sin texto precarga el nombre del archivo', () => {
        const f = crear({ chatId: 1, mensaje: mensaje({ tipo: 'archivo', contenido: '', archivo: { nombre: 'planos.pdf', tamano: 10, tipo: 'application/pdf' } }), miembros });
        expect(f.componentInstance.texto).toBe('planos.pdf');
    });

    it('al aceptar crea el pendiente y cierra', () => {
        const f = crear({ chatId: 1, mensaje: mensaje(), miembros });
        const c = f.componentInstance;
        const creado = { id: 3 } as any;
        store.crearPendiente.and.returnValue(of(creado));
        c.asignadoAId = 2;
        c.fechaLimite = '2026-12-20';
        c.texto = '  Mandar los planos hoy ';
        c.aceptar();
        expect(store.crearPendiente).toHaveBeenCalledWith(1, { mensajeId: 7, texto: 'Mandar los planos hoy', asignadoAId: 2, fechaLimite: '2026-12-20' });
        expect(ref.close).toHaveBeenCalledWith(creado);
    });

    it('sin fecha límite manda null', () => {
        const f = crear({ chatId: 1, mensaje: mensaje(), miembros });
        const c = f.componentInstance;
        store.crearPendiente.and.returnValue(of({} as any));
        c.asignadoAId = 5;
        c.aceptar();
        expect(store.crearPendiente.calls.mostRecent().args[1].fechaLimite).toBeNull();
    });
});

describe('abrirMarcarPendiente', () => {
    it('espera a tener los miembros y abre el diálogo con ellos', () => {
        const lista = new BehaviorSubject<ChatMiembro[]>([]);
        const store = jasmine.createSpyObj<ChatStore>('ChatStore', ['cargarMiembros', 'miembros$']);
        store.miembros$.and.returnValue(lista.asObservable());
        const dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        const m = mensaje();

        abrirMarcarPendiente(dialog, store, 1, m);
        expect(store.cargarMiembros).toHaveBeenCalledWith(1);
        expect(dialog.open).not.toHaveBeenCalled();

        lista.next(miembros);
        expect(dialog.open).toHaveBeenCalledTimes(1);
        expect(dialog.open.calls.mostRecent().args[1]?.data).toEqual({ chatId: 1, mensaje: m, miembros });
        lista.next(miembros);
        expect(dialog.open).toHaveBeenCalledTimes(1);
    });
});
