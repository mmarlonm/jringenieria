import { Injectable, inject } from '@angular/core';
import { AvisosEscritorioService } from 'app/layout/common/notifications/avisos-escritorio.service';
import { SignalRService } from 'app/signalr.service';
import { BehaviorSubject, Observable, filter, map, shareReplay, tap } from 'rxjs';
import { ChatApiService } from './chat-api.service';
import { ChatConversacion, ChatEnviarSticker, ChatMensaje, ChatSticker, ChatMiembro, ChatPendiente, ChatPendienteCrear } from './chat.types';

const POR_PAGINA = 50;

/** Fecha ISO a milisegundos (sin fecha = 0): comparar los textos falla cuando cambian los decimales. */
const ms = (iso?: string | null): number => (iso ? Date.parse(iso) : 0);

/**
 * Estado compartido del chat: lo usan la página `/chat` y el panel lateral. Guarda las conversaciones, los mensajes
 * cargados y los pendientes, y se mantiene al día con los eventos en vivo del hub.
 */
@Injectable({ providedIn: 'root' })
export class ChatStore {
    private _api = inject(ChatApiService);
    private _avisos = inject(AvisosEscritorioService);
    private _hub = inject(SignalRService);

    private _convs = new BehaviorSubject<ChatConversacion[]>([]);
    private _mensajes = new Map<number, BehaviorSubject<ChatMensaje[]>>();
    private _cargadas = new Set<number>();
    private _cargando = new Set<number>();
    private _hayMas = new Map<number, boolean>();
    private _pendientes = new Map<number, BehaviorSubject<ChatPendiente[]>>();
    private _miembros = new Map<number, BehaviorSubject<ChatMiembro[]>>();
    private _mis = new BehaviorSubject<ChatPendiente[]>([]);
    /** Cuántas vistas (página, panel) están mostrando cada conversación. */
    private _mostradas = new Map<number, number>();
    /** Id del último mensaje ajeno que llegó por conversación (para no limpiar de más al leer en otra pestaña). */
    private _ultimoAjeno = new Map<number, number>();
    private _iniciado = false;

    readonly conversaciones$: Observable<ChatConversacion[]> = this._convs.asObservable();
    /** No leídos de las conversaciones no silenciadas (el número del menú y del botón del chat). */
    readonly noLeidosTotal$: Observable<number> = this._convs.pipe(
        map((l) => l.filter((c) => !c.silenciado).reduce((n, c) => n + c.noLeidos, 0))
    );
    readonly misPendientes$: Observable<ChatPendiente[]> = this._mis.asObservable();

    // ── Arranque ─────────────────────────────────────────────────────

    /** Se puede llamar muchas veces: se engancha una sola. */
    iniciar(): void {
        if (this._iniciado) return;
        this._iniciado = true;
        this.cargarConversaciones();
        this._hub.connectionEstablished.pipe(filter(Boolean)).subscribe(() => this.alReconectar());
        this._hub.evento$<ChatMensaje>('ChatMensaje').subscribe((m) => this.alLlegarMensaje(m));
        this._hub.evento$<{ chatId: number; hastaMensajeId: number }>('ChatLeido').subscribe((e) => this.alLeerEnOtraPestana(e.chatId, e.hastaMensajeId));
        this._hub.evento$<{ chatId: number }>('ChatActualizado').subscribe((e) => this.alActualizarse(e?.chatId));
        this._hub.evento$<ChatPendiente>('ChatPendiente').subscribe((p) => this.alCambiarPendiente(p));
        document.addEventListener('visibilitychange', () => {
            if (this.pestanaVisible()) [...this._mostradas.keys()].forEach((id) => this.marcarLeida(id));
        });
    }

    /** Olvida todo lo del usuario actual (al cerrar sesión): el siguiente en entrar no debe ver nada ajeno. */
    reiniciar(): void {
        this._convs.next([]);
        this._mis.next([]);
        [this._mensajes, this._pendientes, this._miembros].forEach((m) => m.forEach((s) => s.next([])));
        this._cargadas.clear();
        this._cargando.clear();
        this._hayMas.clear();
        this._ultimoAjeno.clear();
    }

    /** Al volver la conexión: cuentas del servidor, lo que llegó durante el corte y lo que se está viendo queda leído. */
    private alReconectar(): void {
        this.cargarConversaciones().subscribe({
            next: () => [...this._cargadas].forEach((id) => this.refrescar(id)),
            error: () => undefined
        });
    }

    private refrescar(chatId: number): void {
        this._api.mensajes(chatId).subscribe({
            next: (l) => {
                const s = this.sujeto(this._mensajes, chatId);
                s.next(this.mezclar(s.value, l));
                this.marcarLeida(chatId);
            },
            error: () => undefined
        });
    }

    private alLeerEnOtraPestana(chatId: number, hastaMensajeId: number): void {
        if (hastaMensajeId >= (this._ultimoAjeno.get(chatId) ?? 0)) this.poner(chatId, { noLeidos: 0 });
        else this.cargarConversaciones();
    }

    protected pestanaVisible(): boolean {
        return document.visibilityState === 'visible';
    }

    /** Mi id de usuario (para distinguir mis mensajes en la pantalla). */
    get yoId(): number {
        return this.yo;
    }

    private get yo(): number {
        try {
            return Number(JSON.parse(localStorage.getItem('userInformation') || '{}')?.usuario?.id) || 0;
        } catch {
            return 0;
        }
    }

    // ── Conversaciones ───────────────────────────────────────────────

    cargarConversaciones(): Observable<ChatConversacion[]> {
        const o = this._api.conversaciones().pipe(
            tap((l) => this._convs.next(this.ordenar(l))),
            shareReplay(1)
        );
        o.subscribe({ error: () => undefined });
        return o;
    }

    contactos() {
        return this._api.contactos();
    }

    directo(usuarioId: number): Observable<ChatConversacion> {
        return this._api.directo(usuarioId).pipe(tap((c) => this.agregarConversacion(c)));
    }

    crearGrupo(nombre: string, miembros: number[]): Observable<ChatConversacion> {
        return this._api.crearGrupo(nombre, miembros).pipe(tap((c) => this.agregarConversacion(c)));
    }

    renombrar(chatId: number, nombre: string): Observable<void> {
        return this._api.renombrar(chatId, nombre).pipe(tap(() => this.poner(chatId, { nombre })));
    }

    silenciar(chatId: number, silenciado: boolean): Observable<void> {
        return this._api.silenciar(chatId, silenciado).pipe(tap(() => this.poner(chatId, { silenciado })));
    }

    // ── Miembros ─────────────────────────────────────────────────────

    miembros$(chatId: number): Observable<ChatMiembro[]> {
        return this.sujeto(this._miembros, chatId).asObservable();
    }

    cargarMiembros(chatId: number): void {
        this._api.miembros(chatId).subscribe({
            next: (l) => this.sujeto(this._miembros, chatId).next(l),
            error: () => undefined
        });
    }

    agregarMiembros(chatId: number, usuarioIds: number[]): Observable<void> {
        return this._api.agregarMiembros(chatId, usuarioIds).pipe(tap(() => this.cargarMiembros(chatId)));
    }

    quitarMiembro(chatId: number, usuarioId: number): Observable<void> {
        return this._api.quitarMiembro(chatId, usuarioId).pipe(tap(() => this.cargarConversaciones()));
    }

    // ── Mensajes ─────────────────────────────────────────────────────

    mensajes$(chatId: number): Observable<ChatMensaje[]> {
        return this.sujeto(this._mensajes, chatId).asObservable();
    }

    hayMasAnteriores(chatId: number): boolean {
        return this._hayMas.get(chatId) ?? false;
    }

    /** Carga la primera página (una sola vez) y, si se está mostrando, marca la conversación como leída. */
    abrir(chatId: number): void {
        if (this._cargadas.has(chatId) || this._cargando.has(chatId)) {
            this.marcarLeida(chatId);
            return;
        }
        this._cargando.add(chatId);
        this._api.mensajes(chatId).subscribe({
            next: (l) => {
                const s = this.sujeto(this._mensajes, chatId);
                s.next(this.mezclar(s.value, l));
                this._hayMas.set(chatId, l.length >= POR_PAGINA);
                this._cargadas.add(chatId);
                this._cargando.delete(chatId);
                this.marcarLeida(chatId);
            },
            error: () => this._cargando.delete(chatId)
        });
    }

    /** Antepone la página anterior; devuelve cuántos mensajes llegaron. */
    cargarAnteriores(chatId: number): Observable<number> {
        const s = this.sujeto(this._mensajes, chatId);
        return this._api.mensajes(chatId, s.value[0]?.id).pipe(
            tap((l) => {
                s.next(this.mezclar(s.value, l));
                this._hayMas.set(chatId, l.length >= POR_PAGINA);
            }),
            map((l) => l.length)
        );
    }

    enviar(chatId: number, texto: string): Observable<ChatMensaje> {
        return this._api.enviar(chatId, texto).pipe(tap((m) => this.alLlegarMensaje(m)));
    }

    enviarArchivo(chatId: number, archivo: File, texto?: string): Observable<ChatMensaje> {
        return this._api.enviarArchivo(chatId, archivo, texto).pipe(tap((m) => this.alLlegarMensaje(m)));
    }

    enviarSticker(chatId: number, dto: ChatEnviarSticker): Observable<ChatMensaje> {
        return this._api.enviarSticker(chatId, dto).pipe(tap((m) => this.alLlegarMensaje(m)));
    }

    /** Guarda en «Mis stickers» la imagen o GIF de un mensaje. */
    guardarSticker(mensajeId: number): Observable<ChatSticker> {
        return this._api.guardarStickerDesdeMensaje(mensajeId);
    }

    descargar(mensajeId: number): Observable<Blob> {
        return this._api.descargar(mensajeId);
    }

    /** Una vista empieza (`true`) o deja (`false`) de mostrar la conversación: mientras se muestra, lo que llega se da por leído. */
    mostrar(chatId: number, visible: boolean): void {
        const n = Math.max(0, (this._mostradas.get(chatId) ?? 0) + (visible ? 1 : -1));
        if (n === 0) this._mostradas.delete(chatId);
        else this._mostradas.set(chatId, n);
        if (visible && n === 1) this.marcarLeida(chatId);
    }

    private estaViendo(chatId: number): boolean {
        return this._mostradas.has(chatId) && this.pestanaVisible();
    }

    private marcarLeida(chatId: number): void {
        if (!this.estaViendo(chatId)) return;
        const c = this._convs.value.find((x) => x.id === chatId);
        const mensajes = this._mensajes.get(chatId)?.value ?? [];
        const ultimo = mensajes[mensajes.length - 1];
        if (!c || c.noLeidos <= 0 || !ultimo) return;
        this._api.leido(chatId, ultimo.id).subscribe({ error: () => undefined });
        this.poner(chatId, { noLeidos: 0 });
    }

    private alLlegarMensaje(m: ChatMensaje): void {
        this.agregarMensaje(m);
        const c = this._convs.value.find((x) => x.id === m.chatId);
        const ajeno = m.remitenteId !== this.yo && m.tipo !== 'sistema';
        if (ajeno) this._ultimoAjeno.set(m.chatId, Math.max(m.id, this._ultimoAjeno.get(m.chatId) ?? 0));

        if (!c) {
            // Una conversación nueva: el servidor ya cuenta sus no leídos; solo falta avisar.
            this.cargarConversaciones().subscribe((l) => {
                const nueva = l.find((x) => x.id === m.chatId);
                if (nueva && ajeno && nueva.noLeidos > 0 && !nueva.silenciado) this.avisar(m, nueva);
            });
            return;
        }

        const nueva: ChatConversacion = { ...c, ultimoMensaje: this.vistaPrevia(m), ultimoMensajeEn: m.fecha };
        if (ajeno) {
            if (this.estaViendo(m.chatId)) {
                this._api.leido(m.chatId, m.id).subscribe({ error: () => undefined });
            } else {
                nueva.noLeidos = c.noLeidos + 1;
                if (!c.silenciado) this.avisar(m, nueva);
            }
        }
        this._convs.next(this.ordenar(this._convs.value.map((x) => (x.id === c.id ? nueva : x))));
    }

    private agregarMensaje(m: ChatMensaje): void {
        const s = this._mensajes.get(m.chatId);
        if (!s || s.value.some((x) => x.id === m.id)) return;
        s.next(this.mezclar(s.value, [m]));
    }

    private avisar(m: ChatMensaje, c: ChatConversacion): void {
        void this._avisos.avisar([
            {
                id: 'chat-' + m.id,
                title: c.esGrupo ? `${m.remitenteNombre} · ${c.nombre}` : m.remitenteNombre,
                description: this.vistaPrevia(m),
                time: m.fecha,
                read: false,
                view: true,
                link: '/chat?c=' + m.chatId,
                useRouter: true
            }
        ]);
    }

    private vistaPrevia(m: ChatMensaje): string {
        if (m.tipo === 'sticker') return m.archivo?.tipo === 'image/gif' ? 'GIF' : 'Sticker';
        return m.tipo === 'archivo' && !m.contenido ? '📎 ' + (m.archivo?.nombre ?? 'archivo') : m.contenido;
    }

    // ── Pendientes ───────────────────────────────────────────────────

    pendientes$(chatId: number): Observable<ChatPendiente[]> {
        return this.sujeto(this._pendientes, chatId).asObservable();
    }

    cargarPendientes(chatId: number): void {
        this._api.pendientes(chatId).subscribe({
            next: (l) => this.sujeto(this._pendientes, chatId).next(l),
            error: () => undefined
        });
    }

    cargarMisPendientes(): void {
        this._api.misPendientes().subscribe({ next: (l) => this._mis.next(l), error: () => undefined });
    }

    crearPendiente(chatId: number, dto: ChatPendienteCrear): Observable<ChatPendiente> {
        return this._api.crearPendiente(chatId, dto).pipe(tap((p) => this.alCambiarPendiente(p)));
    }

    cambiarPendiente(pendienteId: number, hecho: boolean): Observable<ChatPendiente> {
        return this._api.cambiarPendiente(pendienteId, hecho).pipe(tap((p) => this.alCambiarPendiente(p)));
    }

    private alCambiarPendiente(recibido: ChatPendiente): void {
        // El evento trae el nombre visto por quien actuó; en un uno a uno el mío es el de la otra persona.
        const nombre = this._convs.value.find((c) => c.id === recibido.chatId)?.nombre;
        const p = nombre ? { ...recibido, chatNombre: nombre } : recibido;
        const s = this._pendientes.get(p.chatId);
        if (s) {
            s.next(this.ordenarPendientes(this.upsert(s.value, p)));
            this.poner(p.chatId, { pendientesAbiertos: s.value.filter((x) => !x.hecho).length });
        } else {
            this.cargarConversaciones();
        }
        const mios = this._mis.value.filter((x) => x.id !== p.id);
        this._mis.next(p.asignadoAId === this.yo && !p.hecho ? this.ordenarPendientes([...mios, p]) : mios);
    }

    private ordenarPendientes(l: ChatPendiente[]): ChatPendiente[] {
        const abiertos = l.filter((p) => !p.hecho).sort((a, b) =>
            (a.fechaLimite ? 0 : 1) - (b.fechaLimite ? 0 : 1) || (a.fechaLimite ?? '').localeCompare(b.fechaLimite ?? '') || a.id - b.id);
        const hechos = l.filter((p) => p.hecho).sort((a, b) => ms(b.fechaHecho) - ms(a.fechaHecho) || b.id - a.id);
        return [...abiertos, ...hechos];
    }

    private upsert(l: ChatPendiente[], p: ChatPendiente): ChatPendiente[] {
        return [...l.filter((x) => x.id !== p.id), p];
    }

    // ── Apoyo ────────────────────────────────────────────────────────

    private alActualizarse(chatId?: number): void {
        this.cargarConversaciones();
        const ids = chatId != null ? [...this._miembros.keys()].filter((id) => id === chatId) : [...this._miembros.keys()];
        ids.forEach((id) => this.cargarMiembros(id));
    }

    private agregarConversacion(c: ChatConversacion): void {
        this._convs.next(this.ordenar([...this._convs.value.filter((x) => x.id !== c.id), c]));
    }

    private poner(chatId: number, cambios: Partial<ChatConversacion>): void {
        this._convs.next(this._convs.value.map((c) => (c.id === chatId ? { ...c, ...cambios } : c)));
    }

    private sujeto<T>(mapa: Map<number, BehaviorSubject<T[]>>, chatId: number): BehaviorSubject<T[]> {
        let s = mapa.get(chatId);
        if (!s) {
            s = new BehaviorSubject<T[]>([]);
            mapa.set(chatId, s);
        }
        return s;
    }

    /** Une dos listas de mensajes sin repetir ids, en orden de llegada. */
    private mezclar(a: ChatMensaje[], b: ChatMensaje[]): ChatMensaje[] {
        const porId = new Map<number, ChatMensaje>();
        [...a, ...b].forEach((m) => porId.set(m.id, m));
        return [...porId.values()].sort((x, y) => x.id - y.id);
    }

    private ordenar(l: ChatConversacion[]): ChatConversacion[] {
        return [...l].sort((a, b) => ms(b.ultimoMensajeEn) - ms(a.ultimoMensajeEn) || b.id - a.id);
    }
}
