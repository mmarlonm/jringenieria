import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ChatAvatarComponent } from '../avatar/chat-avatar.component';
import { ChatStore } from '../chat.store';
import { ChatConversacion } from '../chat.types';
import { NuevaConversacionDialogComponent } from '../dialogs/nueva-conversacion-dialog/nueva-conversacion-dialog.component';

/** Columna izquierda: conversaciones y «Mis pendientes». */
@Component({
    selector: 'app-chat-lista-conversaciones',
    standalone: true,
    imports: [AsyncPipe, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule, ChatAvatarComponent],
    templateUrl: './lista-conversaciones.component.html'
})
export class ListaConversacionesComponent {
    @Input() seleccionada?: number;
    @Output() elegir = new EventEmitter<number>();

    pestana: 'chats' | 'pendientes' = 'chats';
    busqueda = '';

    constructor(
        public store: ChatStore,
        private _dialog: MatDialog
    ) {}

    filtrar(l: ChatConversacion[]): ChatConversacion[] {
        const q = this.busqueda.trim().toLowerCase();
        return q ? l.filter((c) => c.nombre.toLowerCase().includes(q)) : l;
    }

    verPendientes(): void {
        this.pestana = 'pendientes';
        this.store.cargarMisPendientes();
    }

    hora(fecha?: string | null): string {
        if (!fecha) return '';
        const d = new Date(fecha);
        const hoy = new Date();
        return d.toDateString() === hoy.toDateString()
            ? d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
            : d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' });
    }

    nuevoChat(): void {
        this._dialog
            .open(NuevaConversacionDialogComponent, { data: { modo: 'directo' }, autoFocus: false })
            .afterClosed()
            .subscribe((r?: { usuarioId: number }) => {
                if (r) this.store.directo(r.usuarioId).subscribe((c) => this.elegir.emit(c.id));
            });
    }

    nuevoGrupo(): void {
        this._dialog
            .open(NuevaConversacionDialogComponent, { data: { modo: 'grupo' }, autoFocus: false })
            .afterClosed()
            .subscribe((r?: { nombre: string; miembros: number[] }) => {
                if (r) this.store.crearGrupo(r.nombre, r.miembros).subscribe((c) => this.elegir.emit(c.id));
            });
    }
}
