import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatAvatarComponent } from '../avatar/chat-avatar.component';
import { ChatStore } from '../chat.store';
import { ChatConversacion, ChatMensaje, ChatMiembro, ChatPendiente } from '../chat.types';
import { NuevaConversacionDialogComponent } from '../dialogs/nueva-conversacion-dialog/nueva-conversacion-dialog.component';

type Pestana = 'pendientes' | 'miembros' | 'archivos';

/** Columna derecha de la conversación: pendientes, miembros y archivos. */
@Component({
    selector: 'app-chat-panel-detalle',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, ChatAvatarComponent],
    templateUrl: './panel-detalle.component.html'
})
export class PanelDetalleComponent implements OnChanges, OnDestroy {
    @Input() chatId!: number;
    @Input() pestana: Pestana = 'pendientes';
    @Output() irAMensaje = new EventEmitter<number>();
    /** Yo dejé el grupo: la página debe volver a la lista. */
    @Output() salio = new EventEmitter<void>();

    readonly pestanas: { id: Pestana; texto: string }[] = [
        { id: 'pendientes', texto: 'Pendientes' },
        { id: 'miembros', texto: 'Miembros' },
        { id: 'archivos', texto: 'Archivos' }
    ];
    conversacion?: ChatConversacion;
    pendientes: ChatPendiente[] = [];
    miembros: ChatMiembro[] = [];
    archivos: ChatMensaje[] = [];
    verHechos = false;
    private _subs = new Subscription();

    constructor(
        private _store: ChatStore,
        private _dialog: MatDialog
    ) {}

    get abiertos(): ChatPendiente[] {
        return this.pendientes.filter((p) => !p.hecho);
    }

    get hechos(): ChatPendiente[] {
        return this.pendientes.filter((p) => p.hecho);
    }

    get yo(): number {
        return this._store.yoId;
    }

    get esGrupo(): boolean {
        return !!this.conversacion?.esGrupo;
    }

    get soyAdmin(): boolean {
        return this.esGrupo && !!this.conversacion?.soyAdmin;
    }

    ngOnChanges(c: SimpleChanges): void {
        if (!c['chatId']) return;
        this._subs.unsubscribe();
        this._subs = new Subscription();
        this.verHechos = false;
        this._subs.add(this._store.conversaciones$.subscribe((l) => (this.conversacion = l.find((x) => x.id === this.chatId))));
        this._subs.add(this._store.pendientes$(this.chatId).subscribe((l) => (this.pendientes = l)));
        this._subs.add(this._store.miembros$(this.chatId).subscribe((l) => (this.miembros = l)));
        this._subs.add(this._store.mensajes$(this.chatId).subscribe((l) => (this.archivos = l.filter((m) => m.tipo === 'archivo' && m.archivo))));
        this._store.cargarPendientes(this.chatId);
        this._store.cargarMiembros(this.chatId);
    }

    ngOnDestroy(): void {
        this._subs.unsubscribe();
    }

    // ── Pendientes ───────────────────────────────────────────────────

    puedeCambiar(p: ChatPendiente): boolean {
        return p.asignadoAId === this.yo || p.creadoPorId === this.yo;
    }

    vencido(p: ChatPendiente): boolean {
        if (p.hecho || !p.fechaLimite) return false;
        const d = new Date();
        const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return p.fechaLimite < hoy;
    }

    fecha(f: string): string {
        const [a, m, d] = f.split('-');
        return `${d}/${m}/${a}`;
    }

    cambiar(p: ChatPendiente, hecho: boolean): void {
        this._store.cambiarPendiente(p.id, hecho).subscribe({ error: () => this._store.cargarPendientes(this.chatId) });
    }

    // ── Miembros ─────────────────────────────────────────────────────

    renombrar(): void {
        Swal.fire({ title: 'Nombre del grupo', input: 'text', inputValue: this.conversacion?.nombre ?? '', showCancelButton: true, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar' }).then((r) => {
            const nombre = String(r.value ?? '').trim();
            if (r.isConfirmed && nombre) this._store.renombrar(this.chatId, nombre).subscribe();
        });
    }

    agregar(): void {
        this._dialog
            .open(NuevaConversacionDialogComponent, { data: { modo: 'agregar', excluir: this.miembros.map((m) => m.usuarioId) }, autoFocus: false })
            .afterClosed()
            .subscribe((r?: { usuarioIds: number[] }) => {
                if (r?.usuarioIds?.length) this._store.agregarMiembros(this.chatId, r.usuarioIds).subscribe();
            });
    }

    quitar(m: ChatMiembro): void {
        Swal.fire({ titleText: `¿Quitar a ${m.nombre}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'Quitar', cancelButtonText: 'Cancelar' }).then((r) => {
            if (r.isConfirmed) this._store.quitarMiembro(this.chatId, m.usuarioId).subscribe();
        });
    }

    salir(): void {
        Swal.fire({ title: '¿Salir del grupo?', text: 'Ya no verás sus mensajes nuevos.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Salir', cancelButtonText: 'Cancelar' }).then((r) => {
            if (r.isConfirmed) this._store.quitarMiembro(this.chatId, this.yo).subscribe(() => this.salio.emit());
        });
    }

    silenciar(): void {
        this._store.silenciar(this.chatId, !this.conversacion?.silenciado).subscribe();
    }

    // ── Archivos ─────────────────────────────────────────────────────

    tamano(bytes: number): string {
        return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    bajar(m: ChatMensaje): void {
        this._store.descargar(m.id).subscribe((b) => {
            const url = URL.createObjectURL(b);
            const a = document.createElement('a');
            a.href = url;
            a.download = m.archivo?.nombre ?? 'archivo';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000); // revocar de inmediato cancela la descarga en algunos navegadores
        });
    }
}
