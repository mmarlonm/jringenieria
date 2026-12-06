import { Component, Inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ChatAvatarComponent } from '../../avatar/chat-avatar.component';
import { ChatStore } from '../../chat.store';
import { ChatContacto } from '../../chat.types';

export interface NuevaConversacionData {
    modo: 'directo' | 'grupo' | 'agregar';
    /** Personas que no deben aparecer (por ejemplo, quienes ya están en el grupo). */
    excluir?: number[];
}

/** Elegir con quién hablar: una persona, varias para un grupo, o a quién sumar a un grupo. */
@Component({
    selector: 'app-nueva-conversacion-dialog',
    standalone: true,
    imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule, ChatAvatarComponent],
    templateUrl: './nueva-conversacion-dialog.component.html'
})
export class NuevaConversacionDialogComponent implements OnInit {
    nombre = '';
    busqueda = '';
    seleccion: number[] = [];
    contactos: ChatContacto[] = [];

    constructor(
        private _store: ChatStore,
        private _ref: MatDialogRef<NuevaConversacionDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: NuevaConversacionData
    ) {}

    ngOnInit(): void {
        const fuera = new Set(this.data.excluir ?? []);
        this._store.contactos().subscribe((l) => (this.contactos = l.filter((c) => !fuera.has(c.id))));
    }

    get titulo(): string {
        return { directo: 'Nuevo chat', grupo: 'Nuevo grupo', agregar: 'Agregar personas' }[this.data.modo];
    }

    get visibles(): ChatContacto[] {
        const q = this.busqueda.trim().toLowerCase();
        return q ? this.contactos.filter((c) => c.nombre.toLowerCase().includes(q)) : this.contactos;
    }

    get valido(): boolean {
        if (this.data.modo === 'grupo') return !!this.nombre.trim() && this.seleccion.length > 0;
        return this.seleccion.length > 0;
    }

    elegir(c: ChatContacto): void {
        if (this.data.modo === 'directo') {
            this._ref.close({ usuarioId: c.id });
            return;
        }
        this.seleccion = this.seleccion.includes(c.id) ? this.seleccion.filter((x) => x !== c.id) : [...this.seleccion, c.id];
    }

    aceptar(): void {
        if (!this.valido) return;
        this._ref.close(this.data.modo === 'grupo' ? { nombre: this.nombre.trim(), miembros: this.seleccion } : { usuarioIds: this.seleccion });
    }

    cancelar(): void {
        this._ref.close();
    }
}
