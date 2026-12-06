import { SimpleChange } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, of } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatStore } from '../chat.store';
import { ChatConversacion, ChatMensaje, ChatMiembro, ChatPendiente } from '../chat.types';
import { PanelDetalleComponent } from './panel-detalle.component';

const iso = (dias: number) => {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pend = (id: number, extra: Partial<ChatPendiente> = {}): ChatPendiente => ({
    id, chatId: 1, chatNombre: 'Obra', mensajeId: 40 + id, texto: 'Tarea ' + id, asignadoAId: 5, asignadoANombre: 'Yo', creadoPorId: 2, hecho: false, ...extra
});
const miembro = (usuarioId: number, nombre: string, esAdmin = false): ChatMiembro => ({ usuarioId, nombre, esAdmin });

describe('PanelDetalleComponent', () => {
    let fixture: ComponentFixture<PanelDetalleComponent>;
    let store: jasmine.SpyObj<ChatStore>;
    let dialog: jasmine.SpyObj<MatDialog>;
    let pendientes: BehaviorSubject<ChatPendiente[]>;
    let miembros: BehaviorSubject<ChatMiembro[]>;
    let mensajes: BehaviorSubject<ChatMensaje[]>;
    let conv: BehaviorSubject<ChatConversacion[]>;

    function montar(c: Partial<ChatConversacion> = {}, pestana: 'pendientes' | 'miembros' | 'archivos' = 'pendientes') {
        conv.next([{ id: 1, nombre: 'Obra norte', esGrupo: true, noLeidos: 0, silenciado: false, pendientesAbiertos: 0, soyAdmin: false, ...c }]);
        fixture.componentInstance.chatId = 1;
        fixture.componentInstance.pestana = pestana;
        fixture.componentInstance.ngOnChanges({ chatId: new SimpleChange(undefined, 1, true) });
        fixture.detectChanges();
    }

    beforeEach(() => {
        pendientes = new BehaviorSubject<ChatPendiente[]>([]);
        miembros = new BehaviorSubject<ChatMiembro[]>([]);
        mensajes = new BehaviorSubject<ChatMensaje[]>([]);
        conv = new BehaviorSubject<ChatConversacion[]>([]);
        store = jasmine.createSpyObj<ChatStore>('ChatStore',
            ['pendientes$', 'cargarPendientes', 'cambiarPendiente', 'miembros$', 'cargarMiembros', 'agregarMiembros', 'quitarMiembro', 'renombrar', 'silenciar', 'mensajes$', 'descargar'],
            { conversaciones$: conv.asObservable(), yoId: 5 });
        store.pendientes$.and.returnValue(pendientes.asObservable());
        store.miembros$.and.returnValue(miembros.asObservable());
        store.mensajes$.and.returnValue(mensajes.asObservable());
        dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        TestBed.configureTestingModule({
            imports: [PanelDetalleComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }, { provide: MatDialog, useValue: dialog }]
        });
        fixture = TestBed.createComponent(PanelDetalleComponent);
    });

    const el = () => fixture.nativeElement as HTMLElement;
    const q = (id: string) => el().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

    it('carga pendientes y miembros de la conversación', () => {
        montar();
        expect(store.cargarPendientes).toHaveBeenCalledWith(1);
        expect(store.cargarMiembros).toHaveBeenCalledWith(1);
    });

    it('separa abiertos y hechos y marca vencidos', () => {
        pendientes.next([pend(1, { fechaLimite: iso(-2) }), pend(2, { fechaLimite: iso(3) }), pend(3, { hecho: true, fechaLimite: iso(-9) })]);
        montar();
        expect(q('pendiente-1')).toBeTruthy();
        expect(q('pendiente-2')).toBeTruthy();
        expect(q('pendiente-3')).toBeNull(); // hechos, plegados
        expect(q('vencido-1')).toBeTruthy();
        expect(q('vencido-2')).toBeNull();

        expect(q('alternar-hechos')?.textContent).toContain('Hechos (1)');
        q('alternar-hechos')!.click();
        fixture.detectChanges();
        expect(q('pendiente-3')).toBeTruthy();
        expect(q('vencido-3')).toBeNull(); // un pendiente hecho no está vencido
    });

    it('casilla deshabilitada si no soy asignado ni creador', () => {
        pendientes.next([pend(1, { asignadoAId: 1, creadoPorId: 2 }), pend(2, { asignadoAId: 5 }), pend(3, { asignadoAId: 1, creadoPorId: 5 })]);
        montar();
        const caja = (id: number) => q('pendiente-' + id) as HTMLInputElement;
        expect(caja(1).disabled).toBeTrue();
        expect(caja(2).disabled).toBeFalse();
        expect(caja(3).disabled).toBeFalse();
    });

    it('al marcar la casilla cambia el pendiente', () => {
        pendientes.next([pend(2)]);
        store.cambiarPendiente.and.returnValue(of(pend(2, { hecho: true })));
        montar();
        q('pendiente-2')!.click();
        expect(store.cambiarPendiente).toHaveBeenCalledWith(2, true);
    });

    it('clic en el texto emite irAMensaje', () => {
        pendientes.next([pend(2)]);
        montar();
        let id: number | undefined;
        fixture.componentInstance.irAMensaje.subscribe((x) => (id = x));
        q('pendiente-texto-2')!.click();
        expect(id).toBe(42);
    });

    it('admin de un grupo ve renombrar, agregar y quitar; no admin solo salir', () => {
        miembros.next([miembro(5, 'Yo', true), miembro(2, 'Beto')]);
        montar({ soyAdmin: true }, 'miembros');
        expect(q('renombrar')).toBeTruthy();
        expect(q('agregar-miembros')).toBeTruthy();
        expect(q('quitar-2')).toBeTruthy();
        expect(q('quitar-5')).toBeNull(); // a uno mismo se sale, no se quita
        expect(q('salir-grupo')).toBeTruthy();

        montar({ soyAdmin: false }, 'miembros');
        expect(q('renombrar')).toBeNull();
        expect(q('agregar-miembros')).toBeNull();
        expect(q('quitar-2')).toBeNull();
        expect(q('salir-grupo')).toBeTruthy();
    });

    it('en un chat de dos no hay salir ni administrar', () => {
        miembros.next([miembro(5, 'Yo'), miembro(2, 'Beto')]);
        montar({ esGrupo: false, soyAdmin: true }, 'miembros');
        expect(q('salir-grupo')).toBeNull();
        expect(q('agregar-miembros')).toBeNull();
        expect(q('silenciar')).toBeTruthy();
    });

    it('salir del grupo pide confirmación y entonces me quita', async () => {
        miembros.next([miembro(5, 'Yo'), miembro(2, 'Beto', true)]);
        store.quitarMiembro.and.returnValue(of(undefined));
        const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);
        montar({}, 'miembros');
        q('salir-grupo')!.click();
        await fire.calls.mostRecent().returnValue;
        expect(store.quitarMiembro).not.toHaveBeenCalled();

        fire.and.resolveTo({ isConfirmed: true } as any);
        q('salir-grupo')!.click();
        await fire.calls.mostRecent().returnValue;
        expect(store.quitarMiembro).toHaveBeenCalledWith(1, 5);
    });

    it('quitar a un miembro no interpreta su nombre como HTML', () => {
        miembros.next([miembro(5, 'Yo', true), miembro(2, '<img src=x onerror=alert(1)>')]);
        const fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);
        montar({ soyAdmin: true }, 'miembros');
        q('quitar-2')!.click();
        const opciones = fire.calls.mostRecent().args[0] as any;
        expect(opciones.title).toBeUndefined(); // SweetAlert2 inserta `title` como HTML
        expect(opciones.titleText).toContain('<img');
    });

    it('agregar personas abre el diálogo excluyendo a los miembros y las suma', () => {
        miembros.next([miembro(5, 'Yo', true), miembro(2, 'Beto')]);
        dialog.open.and.returnValue({ afterClosed: () => of({ usuarioIds: [9] }) } as any);
        store.agregarMiembros.and.returnValue(of(undefined));
        montar({ soyAdmin: true }, 'miembros');
        q('agregar-miembros')!.click();
        expect(dialog.open.calls.mostRecent().args[1]?.data).toEqual({ modo: 'agregar', excluir: [5, 2] });
        expect(store.agregarMiembros).toHaveBeenCalledWith(1, [9]);
    });

    it('el interruptor silenciar cambia el estado de la conversación', () => {
        store.silenciar.and.returnValue(of(undefined));
        montar({ silenciado: false }, 'miembros');
        q('silenciar')!.click();
        expect(store.silenciar).toHaveBeenCalledWith(1, true);
    });

    it('archivos lista solo los mensajes con archivo', () => {
        const m = (id: number, extra: Partial<ChatMensaje>): ChatMensaje => ({ id, chatId: 1, remitenteId: 2, remitenteNombre: 'Beto', tipo: 'texto', contenido: 'x', fecha: '2026-12-05T15:00:00Z', ...extra });
        mensajes.next([m(1, {}), m(2, { tipo: 'archivo', archivo: { nombre: 'planos.pdf', tamano: 2048, tipo: 'application/pdf' } })]);
        montar({}, 'archivos');
        expect(q('archivo-2')?.textContent).toContain('planos.pdf');
        expect(q('archivo-1')).toBeNull();
    });
});
