import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AlmacenService } from '../almacen.service';
import { Almacen } from '../almacen.types';
import { mensajeErrorAlmacen } from '../almacen.utils';

export interface AlmacenDialogData {
    /** `null` para dar de alta uno nuevo. */
    almacen: Almacen | null;
}

export interface AlmacenDialogResult {
    /** El almacén guardado; `null` cuando desapareció (404) y solo hay que recargar. */
    almacen: Almacen | null;
    mensaje: string;
}

const MAX_TEXTO = 100;

@Component({
    selector: 'app-almacen-almacen-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule
    ],
    templateUrl: './almacen-dialog.component.html'
})
export class AlmacenDialogComponent {
    private readonly _dialogRef = inject<MatDialogRef<AlmacenDialogComponent, AlmacenDialogResult>>(MatDialogRef);
    private readonly _service = inject(AlmacenService);
    private readonly _data = inject<AlmacenDialogData>(MAT_DIALOG_DATA);

    readonly almacen: Almacen | null = this._data.almacen;
    readonly maxTexto = MAX_TEXTO;

    nombre = this.almacen?.nombre ?? '';
    codigo: number | null = this.almacen?.codigoContpaq ?? null;
    sucursal = this.almacen?.sucursal ?? '';

    enviando = false;
    errorMensaje: string | null = null;

    cerrar(): void {
        if (this.enviando) {
            return;
        }
        this._dialogRef.close();
    }

    guardar(): void {
        if (this.enviando) {
            return;
        }
        const nombre = this.nombre.trim();
        const sucursal = this.sucursal.trim();

        if (nombre === '') {
            this.errorMensaje = 'Escribe el nombre del almacén.';
            return;
        }
        if (nombre.length > MAX_TEXTO || sucursal.length > MAX_TEXTO) {
            this.errorMensaje = `El nombre y la sucursal no pueden pasar de ${MAX_TEXTO} caracteres.`;
            return;
        }
        if (this.codigo !== null && (!Number.isInteger(this.codigo) || this.codigo <= 0)) {
            this.errorMensaje = 'El código de CONTPAQi debe ser un número entero mayor que cero.';
            return;
        }

        this.errorMensaje = null;
        this.enviando = true;

        if (!this.almacen) {
            this._service
                .crearAlmacen({ codigoContpaq: this.codigo, nombre, sucursal: sucursal === '' ? null : sucursal })
                .subscribe({
                    next: (creado) =>
                        this._dialogRef.close({ almacen: creado, mensaje: `Se agregó el almacén «${creado.nombre}».` }),
                    error: (err: unknown) => this._fallo(err, 'No se pudo agregar el almacén.')
                });
            return;
        }

        this._service
            .actualizarAlmacen(this.almacen.idAlmacen, {
                codigoContpaq: this.codigo,
                nombre,
                // `null` significa «no cambiar»: para borrar la sucursal se manda texto vacío.
                sucursal,
                activo: this.almacen.activo
            })
            .subscribe({
                next: (guardado) =>
                    this._dialogRef.close({
                        almacen: guardado,
                        mensaje: `Se guardaron los cambios de «${guardado.nombre}».`
                    }),
                error: (err: unknown) => this._fallo(err, 'No se pudieron guardar los cambios.')
            });
    }

    private _fallo(err: unknown, fallback: string): void {
        const status = (err as { status?: number } | null | undefined)?.status;
        if (status === 404) {
            // Otra persona ya lo quitó o no existe: se cierra para recargar la lista.
            this._dialogRef.close({ almacen: null, mensaje: mensajeErrorAlmacen(err, 'El almacén ya no existe.') });
            return;
        }
        this.enviando = false;
        this.errorMensaje = mensajeErrorAlmacen(err, fallback);
    }
}
