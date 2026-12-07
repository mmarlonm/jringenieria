import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Injectable, OnInit, Output, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { ChatApiService } from '../chat-api.service';
import { ChatEnviarSticker, ChatSticker, ChatStickers } from '../chat.types';
import { STICKERS_BASE, rutaStickerBase } from '../stickers-base';

/** URL temporal (blob) de cada sticker subido, por id, para toda la sesión: cerrar y abrir el panel no los vuelve a bajar. */
@Injectable({ providedIn: 'root' })
export class StickersImagenes {
    readonly urls = new Map<number, string>();
}

/** Panel del botón 😊: Paquete JR (base + subidos por admin) y Mis stickers. Emite el sticker elegido; no lo envía. */
@Component({
    selector: 'app-chat-stickers-panel',
    standalone: true,
    imports: [MatButtonModule, MatIconModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './stickers-panel.component.html'
})
export class StickersPanelComponent implements OnInit {
    @Output() elegir = new EventEmitter<ChatEnviarSticker>();

    private _api = inject(ChatApiService);
    private _cdr = inject(ChangeDetectorRef);
    private _cache = inject(StickersImagenes);

    readonly base = STICKERS_BASE;
    readonly ruta = rutaStickerBase;
    pestana: 'paquete' | 'mios' = 'paquete';
    datos: ChatStickers | null = null;
    /** URL temporal (blob) de cada sticker subido, por id. */
    urls: Record<number, string> = {};
    subiendo = false;

    ngOnInit(): void {
        this._api.stickers().subscribe({
            next: (d) => {
                this.datos = d;
                [...d.paquete, ...d.mios].forEach((s) => this.cargar(s));
                this._cdr.markForCheck();
            },
            error: (e) => this.error(e, 'No se pudieron cargar los stickers.')
        });
    }

    get lista(): ChatSticker[] {
        return (this.pestana === 'paquete' ? this.datos?.paquete : this.datos?.mios) ?? [];
    }

    /** En Mis stickers siempre se puede subir; en el Paquete JR, solo un admin. */
    get puedeSubir(): boolean {
        return this.pestana === 'mios' || !!this.datos?.puedoEditarPaquete;
    }

    puedeQuitar(s: ChatSticker): boolean {
        return !s.esPaquete || !!this.datos?.puedoEditarPaquete;
    }

    private cargar(s: ChatSticker): void {
        if (this.urls[s.id]) return;
        const guardada = this._cache.urls.get(s.id);
        if (guardada) {
            this.urls = { ...this.urls, [s.id]: guardada };
            return;
        }
        this._api.imagenSticker(s.id).subscribe({
            next: (b) => {
                const u = URL.createObjectURL(b);
                this._cache.urls.set(s.id, u);
                this.urls = { ...this.urls, [s.id]: u };
                this._cdr.markForCheck();
            },
            error: () => undefined
        });
    }

    subir(ev: Event): void {
        const input = ev.target as HTMLInputElement;
        const archivo = input.files?.[0];
        input.value = '';
        if (!archivo || !this.datos) return;
        const paquete = this.pestana === 'paquete';
        this.subiendo = true;
        this._api.subirSticker(archivo, paquete).subscribe({
            next: (s) => {
                this.subiendo = false;
                const d = this.datos!;
                this.datos = paquete ? { ...d, paquete: [s, ...d.paquete] } : { ...d, mios: [s, ...d.mios] };
                this.cargar(s);
                this._cdr.markForCheck();
            },
            error: (e) => {
                this.subiendo = false;
                this.error(e, 'No se pudo subir el sticker.');
            }
        });
    }

    async quitar(s: ChatSticker): Promise<void> {
        const r = await Swal.fire({
            icon: 'question',
            title: s.esPaquete ? '¿Quitar del Paquete JR?' : '¿Quitar de Mis stickers?',
            text: 'Los mensajes donde ya se envió lo siguen mostrando.',
            showCancelButton: true,
            confirmButtonText: 'Quitar',
            cancelButtonText: 'Cancelar'
        });
        if (!r.isConfirmed) return;
        this._api.quitarSticker(s.id).subscribe({
            next: () => {
                const d = this.datos!;
                this.datos = { ...d, paquete: d.paquete.filter((x) => x.id !== s.id), mios: d.mios.filter((x) => x.id !== s.id) };
                this._cdr.markForCheck();
            },
            error: (e) => this.error(e, 'No se pudo quitar el sticker.')
        });
    }

    private error(e: any, defecto: string): void {
        this._cdr.markForCheck();
        Swal.fire({ icon: 'error', title: 'Stickers', text: e?.error?.mensaje ?? defecto });
    }
}
