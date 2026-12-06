import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { filter, take } from 'rxjs';
import Swal from 'sweetalert2';
import { ChatStore } from '../../chat.store';
import { ChatMensaje, ChatMiembro } from '../../chat.types';

export interface MarcarPendienteData {
    chatId: number;
    mensaje: ChatMensaje;
    miembros: ChatMiembro[];
}

/** Convierte un mensaje en pendiente: texto, a quién se asigna y fecha límite opcional. */
@Component({
    selector: 'app-marcar-pendiente-dialog',
    standalone: true,
    imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
    templateUrl: './marcar-pendiente-dialog.component.html'
})
export class MarcarPendienteDialogComponent {
    texto: string;
    asignadoAId?: number;
    fechaLimite = '';
    guardando = false;
    readonly hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

    constructor(
        private _store: ChatStore,
        private _ref: MatDialogRef<MarcarPendienteDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: MarcarPendienteData
    ) {
        const m = data.mensaje;
        this.texto = (m.contenido || m.archivo?.nombre || '').slice(0, 500);
    }

    get valido(): boolean {
        return !!this.texto.trim() && this.asignadoAId != null && !this.guardando;
    }

    aceptar(): void {
        if (!this.valido) return;
        this.guardando = true;
        this._store
            .crearPendiente(this.data.chatId, {
                mensajeId: this.data.mensaje.id,
                texto: this.texto.trim(),
                asignadoAId: this.asignadoAId!,
                fechaLimite: this.fechaLimite || null
            })
            .subscribe({
                next: (p) => this._ref.close(p),
                error: (e) => {
                    this.guardando = false;
                    Swal.fire({ icon: 'error', title: 'Pendiente', text: e?.error?.mensaje ?? 'No se pudo crear el pendiente.' });
                }
            });
    }

    cancelar(): void {
        this._ref.close();
    }
}

/** Abre el diálogo cuando ya se conocen los miembros de la conversación (los pide si faltan). */
export function abrirMarcarPendiente(dialog: MatDialog, store: ChatStore, chatId: number, mensaje: ChatMensaje): void {
    store.cargarMiembros(chatId);
    store
        .miembros$(chatId)
        .pipe(filter((l) => l.length > 0), take(1))
        .subscribe((miembros) => dialog.open(MarcarPendienteDialogComponent, { data: { chatId, mensaje, miembros } satisfies MarcarPendienteData, autoFocus: false, width: '28rem' }));
}
