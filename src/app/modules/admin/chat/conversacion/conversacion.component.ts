import { ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatStore } from '../chat.store';
import { ChatEnviarSticker, ChatMensaje } from '../chat.types';
import { StickersPanelComponent } from '../stickers-panel/stickers-panel.component';
import { claveBase, rutaStickerBase } from '../stickers-base';

type Elemento = { dia: string } | { m: ChatMensaje; nombre: boolean };

const TAMANO_MAXIMO = 20 * 1024 * 1024;

const clave = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Mensajes de una conversación y la caja para escribir. No lleva encabezado: lo pone quien la usa. */
@Component({
    selector: 'app-chat-conversacion',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, MatMenuModule, StickersPanelComponent],
    templateUrl: './conversacion.component.html'
})
export class ConversacionComponent implements OnChanges, OnDestroy {
    @Input() chatId!: number;
    @Input() compacto = false;
    @Input() esGrupo = false;
    @Output() marcarPendiente = new EventEmitter<ChatMensaje>();

    @ViewChild('lista') lista?: ElementRef<HTMLElement>;

    elementos: Elemento[] = [];
    texto = '';
    cargandoAnteriores = false;
    resaltado?: number;
    panelStickers = false;
    /** La vista está pegada al último mensaje: las imágenes que terminan de cargar no la despegan. */
    private _abajo = true;
    /** URL temporal (blob) de las imágenes ya descargadas, por id de mensaje. */
    miniaturas: Record<number, string> = {};
    private _suscripcion?: Subscription;
    private _pedidas = new Set<number>();
    private _primero?: number;
    private _ultimo?: number;

    constructor(
        public store: ChatStore,
        private _cdr: ChangeDetectorRef
    ) {}

    get hayMas(): boolean {
        return this.store.hayMasAnteriores(this.chatId);
    }

    ngOnChanges(c: SimpleChanges): void {
        if (!c['chatId']) return;
        const anterior = c['chatId'].previousValue as number | undefined;
        if (anterior != null) this.store.mostrar(anterior, false);
        this._suscripcion?.unsubscribe();
        this.liberarMiniaturas();
        this.elementos = [];
        this._primero = this._ultimo = undefined;
        this._abajo = true;
        this._suscripcion = this.store.mensajes$(this.chatId).subscribe((l) => this.construir(l));
        this.store.abrir(this.chatId);
        this.store.mostrar(this.chatId, true);
    }

    ngOnDestroy(): void {
        this._suscripcion?.unsubscribe();
        if (this.chatId != null) this.store.mostrar(this.chatId, false);
        this.liberarMiniaturas();
    }

    private liberarMiniaturas(): void {
        Object.values(this.miniaturas).forEach((u) => URL.revokeObjectURL(u));
        this.miniaturas = {};
        this._pedidas.clear();
    }

    /** Lleva la vista al mensaje y lo resalta 2 s; `false` si no está entre los cargados. */
    irA(mensajeId: number): boolean {
        const nodo = this.lista?.nativeElement.querySelector(`#chat-msg-${mensajeId}`);
        if (!nodo) return false;
        nodo.scrollIntoView({ block: 'center', behavior: 'smooth' });
        this.resaltado = mensajeId;
        setTimeout(() => {
            this.resaltado = undefined;
            this._cdr.markForCheck();
        }, 2000);
        return true;
    }

    // ── Construcción de la lista ─────────────────────────────────────

    private construir(l: ChatMensaje[]): void {
        const antes = this.lista?.nativeElement;
        const alturaPrevia = antes?.scrollHeight ?? 0;
        const cargoAnteriores = this._primero != null && l.length > 0 && l[0].id < this._primero;

        const salida: Elemento[] = [];
        let dia = '';
        let remitente = -1;
        for (const m of l) {
            const k = clave(new Date(m.fecha));
            if (k !== dia) {
                dia = k;
                remitente = -1;
                salida.push({ dia: this.etiquetaDia(new Date(m.fecha)) });
            }
            const nombre = this.esGrupo && m.tipo !== 'sistema' && m.remitenteId !== remitente;
            remitente = m.tipo === 'sistema' ? -1 : m.remitenteId;
            salida.push({ m, nombre });
            if ((m.tipo === 'archivo' || m.tipo === 'sticker') && m.archivo?.tipo?.startsWith('image/')) this.pedirMiniatura(m);
        }
        this.elementos = salida;
        this._primero = l[0]?.id;
        const hayNuevo = l.length > 0 && l[l.length - 1].id !== this._ultimo;
        this._ultimo = l[l.length - 1]?.id;

        this._cdr.detectChanges();
        const caja = this.lista?.nativeElement;
        if (!caja) return;
        if (cargoAnteriores) caja.scrollTop = caja.scrollHeight - alturaPrevia + caja.scrollTop;
        else if (hayNuevo) {
            caja.scrollTop = caja.scrollHeight;
            this._abajo = true;
        }
    }

    alDesplazar(): void {
        const b = this.lista!.nativeElement;
        this._abajo = b.scrollHeight - b.scrollTop - b.clientHeight < 80;
    }

    alCargarImagen(): void {
        const b = this.lista?.nativeElement;
        if (b && this._abajo) b.scrollTop = b.scrollHeight;
    }

    private etiquetaDia(d: Date): string {
        const hoy = new Date();
        const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
        if (clave(d) === clave(hoy)) return 'Hoy';
        if (clave(d) === clave(ayer)) return 'Ayer';
        return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }

    hora(fecha: string): string {
        return new Date(fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    }

    esDia(e: Elemento): e is { dia: string } {
        return 'dia' in e;
    }

    // ── Archivos ─────────────────────────────────────────────────────

    private pedirMiniatura(m: ChatMensaje): void {
        if (this._pedidas.has(m.id)) return;
        this._pedidas.add(m.id);
        this.store.descargar(m.id).subscribe({
            next: (b) => {
                this.miniaturas[m.id] = URL.createObjectURL(b);
                this._cdr.markForCheck();
            },
            error: () => undefined
        });
    }

    tamano(bytes: number): string {
        return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    bajar(m: ChatMensaje): void {
        this.store.descargar(m.id).subscribe({
            next: (b) => {
                const url = URL.createObjectURL(b);
                const a = document.createElement('a');
                a.href = url;
                a.download = m.archivo?.nombre ?? 'archivo';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000); // revocar de inmediato cancela la descarga en algunos navegadores
            },
            error: () => this.error('No se pudo descargar el archivo.')
        });
    }

    adjuntar(ev: Event): void {
        const entrada = ev.target as HTMLInputElement;
        const archivo = entrada.files?.[0];
        entrada.value = '';
        if (!archivo) return;
        if (archivo.size > TAMANO_MAXIMO) {
            this.error('El archivo no puede pasar de 20 MB.');
            return;
        }
        this.store.enviarArchivo(this.chatId, archivo).subscribe({ error: (e) => this.error(this.mensajeDe(e, 'No se pudo enviar el archivo.')) });
    }

    // ── Stickers ─────────────────────────────────────────────────────

    /** SVG del paquete inicial para un mensaje `base:{clave}`; null si no es uno (o la clave no es válida). */
    rutaBase(m: ChatMensaje): string | null {
        const k = claveBase(m.contenido);
        return k ? rutaStickerBase(k) : null;
    }

    /** Imágenes y GIF (archivos o stickers subidos) se pueden guardar como sticker. */
    puedeGuardarSticker(m: ChatMensaje): boolean {
        return (m.tipo === 'archivo' || m.tipo === 'sticker') && !!m.archivo?.tipo?.startsWith('image/');
    }

    @HostListener('document:keydown.escape')
    cerrarStickers(): void {
        this.panelStickers = false;
    }

    enviarSticker(s: ChatEnviarSticker): void {
        this.panelStickers = false;
        this.store.enviarSticker(this.chatId, s).subscribe({ error: (e) => this.error(this.mensajeDe(e, 'No se pudo enviar el sticker.')) });
    }

    guardarSticker(m: ChatMensaje): void {
        this.store.guardarSticker(m.id).subscribe({
            next: () => Swal.fire({ icon: 'success', title: 'Stickers', text: 'Guardado en Mis stickers.', timer: 1500, showConfirmButton: false }),
            error: (e) => this.error(this.mensajeDe(e, 'No se pudo guardar el sticker.'))
        });
    }

    // ── Escribir ─────────────────────────────────────────────────────

    escribiendo(ev: Event): void {
        this.texto = (ev.target as HTMLTextAreaElement).value;
    }

    /** Enter envía; con Shift Angular no dispara `keydown.enter`, así que queda el salto de línea. */
    alEnter(ev: Event): void {
        ev.preventDefault();
        this.enviar();
    }

    enviar(): void {
        const t = this.texto.trim();
        if (!t) return;
        this.texto = '';
        this.store.enviar(this.chatId, t).subscribe({
            error: (e) => {
                this.texto = t;
                this.error(this.mensajeDe(e, 'No se pudo enviar el mensaje.'));
            }
        });
    }

    anteriores(): void {
        if (this.cargandoAnteriores) return;
        this.cargandoAnteriores = true;
        this.store.cargarAnteriores(this.chatId).subscribe({
            next: () => (this.cargandoAnteriores = false),
            error: () => (this.cargandoAnteriores = false)
        });
    }

    private mensajeDe(e: any, defecto: string): string {
        return e?.error?.mensaje ?? defecto;
    }

    private error(texto: string): void {
        Swal.fire({ icon: 'error', title: 'Chat', text: texto });
    }
}
