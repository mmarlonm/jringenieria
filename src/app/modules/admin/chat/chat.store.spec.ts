import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, Subject } from 'rxjs';
import { AvisosEscritorioService } from 'app/layout/common/notifications/avisos-escritorio.service';
import { SignalRService } from 'app/signalr.service';
import { ChatApiService } from './chat-api.service';
import { ChatStore } from './chat.store';
import { ChatConversacion, ChatMensaje, ChatPendiente } from './chat.types';

const YO = 1;

const conv = (id: number, extra: Partial<ChatConversacion> = {}): ChatConversacion => ({
    id, esGrupo: false, nombre: 'Chat ' + id, noLeidos: 0, silenciado: false, pendientesAbiertos: 0, soyAdmin: false,
    ultimoMensajeEn: '2026-12-05T10:00:00Z', ...extra
});

const msg = (id: number, chatId: number, remitenteId = 2, extra: Partial<ChatMensaje> = {}): ChatMensaje => ({
    id, chatId, remitenteId, remitenteNombre: 'Beto', tipo: 'texto', contenido: 'hola ' + id, fecha: '2026-12-05T12:00:00Z', ...extra
});

describe('ChatStore', () => {
    let api: jasmine.SpyObj<ChatApiService>;
    let avisos: jasmine.SpyObj<AvisosEscritorioService>;
    let eventos: Record<string, Subject<any>>;
    let conectado: Subject<boolean>;
    let store: ChatStore;
    let lista: ChatConversacion[];

    function crear(): void {
        TestBed.configureTestingModule({
            providers: [
                { provide: ChatApiService, useValue: api },
                { provide: AvisosEscritorioService, useValue: avisos },
                {
                    provide: SignalRService,
                    useValue: { evento$: (n: string) => eventos[n].asObservable(), connectionEstablished: conectado.asObservable() }
                }
            ]
        });
        store = TestBed.inject(ChatStore);
        spyOn(store as any, 'pestanaVisible').and.returnValue(true);
        store.iniciar();
    }

    const total = () => firstValueFrom(store.noLeidosTotal$);
    const convs = () => firstValueFrom(store.conversaciones$);

    beforeEach(() => {
        localStorage.setItem('userInformation', JSON.stringify({ usuario: { id: YO } }));
        eventos = { ChatMensaje: new Subject(), ChatLeido: new Subject(), ChatActualizado: new Subject(), ChatPendiente: new Subject() };
        conectado = new Subject<boolean>();
        lista = [conv(10), conv(11)];
        api = jasmine.createSpyObj<ChatApiService>('ChatApiService', [
            'conversaciones', 'contactos', 'directo', 'crearGrupo', 'renombrar', 'miembros', 'agregarMiembros', 'quitarMiembro',
            'mensajes', 'enviar', 'enviarArchivo', 'enviarSticker', 'descargar', 'leido', 'silenciar', 'pendientes', 'misPendientes', 'crearPendiente', 'cambiarPendiente'
        ]);
        api.conversaciones.and.callFake(() => of(lista.map(c => ({ ...c }))));
        api.leido.and.returnValue(of(undefined));
        api.mensajes.and.returnValue(of([]));
        api.misPendientes.and.returnValue(of([]));
        avisos = jasmine.createSpyObj<AvisosEscritorioService>('AvisosEscritorioService', ['avisar']);
        avisos.avisar.and.resolveTo();
    });

    afterEach(() => localStorage.removeItem('userInformation'));

    it('mensaje ajeno en conversación no mostrada suma no leídos y avisa', async () => {
        crear();
        eventos['ChatMensaje'].next(msg(100, 10));
        expect(await total()).toBe(1);
        expect(avisos.avisar).toHaveBeenCalledTimes(1);
        const aviso = avisos.avisar.calls.mostRecent().args[0][0];
        expect(aviso.id).toBe('chat-100');
        expect(aviso.description).toBe('hola 100');
        expect(aviso.link).toBe('/chat?c=10');
    });

    it('en un grupo el aviso lleva quién escribe y el nombre del grupo', async () => {
        lista = [conv(10, { esGrupo: true, nombre: 'Ventas' })];
        crear();
        eventos['ChatMensaje'].next(msg(100, 10));
        expect(avisos.avisar.calls.mostRecent().args[0][0].title).toBe('Beto · Ventas');
    });

    it('un archivo sin texto se avisa con su nombre', () => {
        crear();
        eventos['ChatMensaje'].next(msg(100, 10, 2, { tipo: 'archivo', contenido: '', archivo: { nombre: 'plano.pdf', tamano: 3, tipo: 'application/pdf' } }));
        expect(avisos.avisar.calls.mostRecent().args[0][0].description).toBe('📎 plano.pdf');
    });

    it('un sticker se avisa como Sticker y un GIF como GIF, nunca con su clave', () => {
        crear();
        eventos['ChatMensaje'].next(msg(100, 10, 2, { tipo: 'sticker', contenido: 'base:listo' }));
        expect(avisos.avisar.calls.mostRecent().args[0][0].description).toBe('Sticker');
        eventos['ChatMensaje'].next(msg(101, 10, 2, { tipo: 'sticker', contenido: '', archivo: { nombre: 'baile.gif', tamano: 3, tipo: 'image/gif' } }));
        expect(avisos.avisar.calls.mostRecent().args[0][0].description).toBe('GIF');
    });

    it('enviarSticker agrega el mensaje a la conversación', async () => {
        crear();
        api.enviarSticker.and.returnValue(of(msg(200, 10, YO, { tipo: 'sticker', contenido: 'base:ok' }) as any));
        await firstValueFrom(store.enviarSticker(10, { base: 'ok' }));
        expect(api.enviarSticker).toHaveBeenCalledWith(10, { base: 'ok' });
        expect((await convs()).find(c => c.id === 10)!.ultimoMensaje).toBe('Sticker');
    });

    it('mensaje propio (de otra pestaña) no suma ni avisa', async () => {
        crear();
        eventos['ChatMensaje'].next(msg(100, 10, YO));
        expect(await total()).toBe(0);
        expect(avisos.avisar).not.toHaveBeenCalled();
    });

    it('mensaje de sistema no suma ni avisa pero actualiza la lista', async () => {
        crear();
        eventos['ChatMensaje'].next(msg(100, 10, 2, { tipo: 'sistema', contenido: 'Beto salió del grupo' }));
        expect(await total()).toBe(0);
        expect(avisos.avisar).not.toHaveBeenCalled();
        expect((await convs())[0].ultimoMensaje).toBe('Beto salió del grupo');
    });

    it('conversación silenciada suma pero no avisa ni cuenta en el total', async () => {
        lista = [conv(10, { silenciado: true })];
        crear();
        eventos['ChatMensaje'].next(msg(100, 10));
        expect((await convs())[0].noLeidos).toBe(1);
        expect(await total()).toBe(0);
        expect(avisos.avisar).not.toHaveBeenCalled();
    });

    it('conversación mostrada y pestaña visible marca leído sin sumar', async () => {
        crear();
        store.mostrar(10, true);
        eventos['ChatMensaje'].next(msg(100, 10));
        expect(await total()).toBe(0);
        expect(api.leido).toHaveBeenCalledWith(10, 100);
        expect(avisos.avisar).not.toHaveBeenCalled();
    });

    it('mostrada pero con la pestaña oculta sí suma y avisa', async () => {
        crear();
        (store as any).pestanaVisible.and.returnValue(false);
        store.mostrar(10, true);
        eventos['ChatMensaje'].next(msg(100, 10));
        expect(await total()).toBe(1);
        expect(avisos.avisar).toHaveBeenCalled();
    });

    it('ChatLeido de otra pestaña limpia el contador', async () => {
        lista = [conv(10, { noLeidos: 3 })];
        crear();
        expect(await total()).toBe(3);
        eventos['ChatLeido'].next({ chatId: 10, hastaMensajeId: 50 });
        expect(await total()).toBe(0);
    });

    it('mensaje repetido por id no se duplica', async () => {
        api.mensajes.and.returnValue(of([msg(1, 10)]));
        crear();
        store.abrir(10);
        eventos['ChatMensaje'].next(msg(2, 10));
        eventos['ChatMensaje'].next(msg(2, 10));
        const lista$ = await firstValueFrom(store.mensajes$(10));
        expect(lista$.map(m => m.id)).toEqual([1, 2]);
    });

    it('mensaje de conversación desconocida recarga la lista y avisa', async () => {
        crear();
        api.conversaciones.calls.reset();
        lista = [conv(10), conv(11), conv(12, { noLeidos: 1 })];
        eventos['ChatMensaje'].next(msg(100, 12));
        expect(api.conversaciones).toHaveBeenCalledTimes(1);
        expect(await total()).toBe(1);
        expect(avisos.avisar).toHaveBeenCalledTimes(1);
    });

    it('la conversación con mensaje nuevo sube al principio', async () => {
        lista = [conv(10, { ultimoMensajeEn: '2026-12-05T10:00:00Z' }), conv(11, { ultimoMensajeEn: '2026-12-05T09:00:00Z' })];
        crear();
        eventos['ChatMensaje'].next(msg(100, 11));
        expect((await convs()).map(c => c.id)).toEqual([11, 10]);
    });

    it('abrir carga la primera página, avisa si hay más y cargarAnteriores la antepone', async () => {
        const primera = Array.from({ length: 50 }, (_, i) => msg(51 + i, 10));
        api.mensajes.and.returnValues(of(primera), of([msg(40, 10), msg(41, 10)]));
        crear();
        store.abrir(10);
        expect(store.hayMasAnteriores(10)).toBeTrue();
        const n = await firstValueFrom(store.cargarAnteriores(10));
        expect(n).toBe(2);
        expect(api.mensajes.calls.mostRecent().args).toEqual([10, 51]);
        expect(store.hayMasAnteriores(10)).toBeFalse();
        expect((await firstValueFrom(store.mensajes$(10)))[0].id).toBe(40);
    });

    it('al abrir una conversación mostrada con no leídos marca leído hasta el último', async () => {
        lista = [conv(10, { noLeidos: 2 })];
        api.mensajes.and.returnValue(of([msg(7, 10), msg(8, 10)]));
        crear();
        store.mostrar(10, true);
        store.abrir(10);
        expect(api.leido).toHaveBeenCalledWith(10, 8);
        expect(await total()).toBe(0);
    });

    it('enviar agrega el mensaje de inmediato y el evento posterior no lo duplica', async () => {
        api.enviar.and.returnValue(of(msg(5, 10, YO)));
        crear();
        store.abrir(10);
        await firstValueFrom(store.enviar(10, 'hola'));
        eventos['ChatMensaje'].next(msg(5, 10, YO));
        expect((await firstValueFrom(store.mensajes$(10))).map(m => m.id)).toEqual([5]);
    });

    it('un pendiente asignado a mí entra a Mis pendientes y al cerrarse sale', async () => {
        crear();
        const p: ChatPendiente = { id: 1, chatId: 10, chatNombre: 'Ventas', texto: 'x', asignadoAId: YO, asignadoANombre: 'Yo', creadoPorId: 2, hecho: false };
        eventos['ChatPendiente'].next(p);
        expect((await firstValueFrom(store.misPendientes$)).map(x => x.id)).toEqual([1]);
        eventos['ChatPendiente'].next({ ...p, hecho: true });
        expect(await firstValueFrom(store.misPendientes$)).toEqual([]);
    });

    it('al reconectar el hub recarga las conversaciones', () => {
        crear();
        api.conversaciones.calls.reset();
        conectado.next(true);
        expect(api.conversaciones).toHaveBeenCalledTimes(1);
    });

    it('ChatActualizado recarga las conversaciones', () => {
        crear();
        api.conversaciones.calls.reset();
        eventos['ChatActualizado'].next({ chatId: 10 });
        expect(api.conversaciones).toHaveBeenCalledTimes(1);
    });

    it('ChatActualizado solo recarga los miembros de esa conversación', () => {
        api.miembros.and.returnValue(of([]));
        crear();
        store.cargarMiembros(10);
        store.cargarMiembros(11);
        api.miembros.calls.reset();
        eventos['ChatActualizado'].next({ chatId: 10 });
        expect(api.miembros.calls.allArgs()).toEqual([[10]]);
    });

    it('reiniciar olvida conversaciones, mensajes y pendientes del usuario anterior', async () => {
        api.mensajes.and.returnValue(of([msg(1, 10)]));
        crear();
        store.abrir(10);
        expect((await firstValueFrom(store.mensajes$(10))).length).toBe(1);
        eventos['ChatPendiente'].next({ id: 1, chatId: 10, chatNombre: 'x', texto: 'x', asignadoAId: YO, asignadoANombre: 'Yo', creadoPorId: 2, hecho: false });

        store.reiniciar();
        expect(await firstValueFrom(store.mensajes$(10))).toEqual([]);
        expect(await convs()).toEqual([]);
        expect(await firstValueFrom(store.misPendientes$)).toEqual([]);

        api.mensajes.calls.reset();
        store.abrir(10); // otro usuario: debe volver a pedir al servidor
        expect(api.mensajes).toHaveBeenCalledTimes(1);
    });

    it('al reconectar trae lo que llegó durante el corte y marca leído lo que se está viendo', async () => {
        api.mensajes.and.returnValue(of([msg(1, 10)]));
        crear();
        store.abrir(10);
        store.mostrar(10, true);
        lista = [conv(10, { noLeidos: 2 }), conv(11)]; // lo que el servidor cuenta al volver
        api.mensajes.and.returnValue(of([msg(1, 10), msg(2, 10), msg(3, 10)]));
        api.leido.calls.reset();
        conectado.next(true);
        expect((await firstValueFrom(store.mensajes$(10))).map(m => m.id)).toEqual([1, 2, 3]);
        expect(api.leido).toHaveBeenCalledWith(10, 3);
        expect(await total()).toBe(0);
    });

    it('ChatLeido atrasado no pone en cero y pide la cuenta real al servidor', async () => {
        lista = [conv(10, { noLeidos: 1 })];
        crear();
        eventos['ChatMensaje'].next(msg(60, 10)); // recibido aquí, sin leer
        expect(await total()).toBe(2);
        api.conversaciones.calls.reset();
        eventos['ChatLeido'].next({ chatId: 10, hastaMensajeId: 50 }); // la otra pestaña solo había leído hasta el 50
        expect(api.conversaciones).toHaveBeenCalledTimes(1);
        expect(await total()).toBe(1); // la cuenta del servidor, no 0
        eventos['ChatLeido'].next({ chatId: 10, hastaMensajeId: 60 });
        expect(await total()).toBe(0);
    });

    it('un pendiente en vivo usa el nombre de la conversación de quien lo recibe', async () => {
        lista = [conv(10, { nombre: 'Ana Asesora' })];
        crear();
        eventos['ChatPendiente'].next({ id: 1, chatId: 10, chatNombre: 'Beto Bravo', texto: 'x', asignadoAId: YO, asignadoANombre: 'Yo', creadoPorId: 2, hecho: false });
        expect((await firstValueFrom(store.misPendientes$))[0].chatNombre).toBe('Ana Asesora');
    });
});
