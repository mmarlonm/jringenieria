import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

export interface MotivoDialogData {
    titulo: string;
    descripcion?: string;
    etiqueta?: string;
    placeholder?: string;
    textoConfirmar?: string;
    textoCancelar?: string;
    colorConfirmar?: 'primary' | 'warn';
    /** Por omisión true: muestra campo de texto. False para solo confirmación. */
    mostrarCampoTexto?: boolean;
    /** Por omisión true cuando mostrarCampoTexto es true. False para comentario opcional. */
    requerido?: boolean;
    minCaracteres?: number;
    maxCaracteres?: number;
}

export interface MotivoDialogResult {
    confirmado: true;
    texto: string;
}

@Component({
    selector: 'app-almacen-motivo-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule
    ],
    templateUrl: './motivo-dialog.component.html'
})
export class MotivoDialogComponent {
    private readonly _dialogRef = inject<MatDialogRef<MotivoDialogComponent, MotivoDialogResult>>(MatDialogRef);
    readonly data = inject<MotivoDialogData>(MAT_DIALOG_DATA);

    readonly mostrarCampoTexto = this.data.mostrarCampoTexto ?? true;
    readonly requerido = this.mostrarCampoTexto ? (this.data.requerido ?? true) : false;
    readonly minCaracteres = this.data.minCaracteres ?? 5;
    readonly maxCaracteres = this.data.maxCaracteres ?? 500;
    readonly etiqueta = this.data.etiqueta ?? 'Motivo';
    readonly placeholder = this.data.placeholder ?? 'Escribe el motivo...';
    readonly textoConfirmar = this.data.textoConfirmar ?? 'Confirmar';
    readonly textoCancelar = this.data.textoCancelar ?? 'Cancelar';
    readonly colorConfirmar = this.data.colorConfirmar ?? 'primary';

    texto = '';
    errorMensaje: string | null = null;

    cancelar(): void {
        this._dialogRef.close();
    }

    confirmar(): void {
        if (!this.mostrarCampoTexto) {
            this._dialogRef.close({ confirmado: true, texto: '' });
            return;
        }

        const limpio = this.texto.trim();
        if (this.requerido && limpio.length < this.minCaracteres) {
            this.errorMensaje = `Ingresa al menos ${this.minCaracteres} caracteres.`;
            return;
        }
        if (limpio.length > this.maxCaracteres) {
            this.errorMensaje = `El texto no puede exceder ${this.maxCaracteres} caracteres.`;
            return;
        }

        this.errorMensaje = null;
        this._dialogRef.close({ confirmado: true, texto: limpio });
    }
}
