import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { AlmacenService } from '../almacen.service';
import { Devolucion, EstatusDestinoDevolucion, ResolucionDevolucion } from '../almacen.types';
import {
    claseEstatusDevolucion,
    destinosDevolucion,
    etiquetaEstatusDevolucion,
    etiquetaMotivoDevolucion,
    etiquetaResolucionDevolucion,
    mensajeErrorAlmacen,
    RESOLUCIONES_DEVOLUCION
} from '../almacen.utils';

export interface DevolucionDialogData {
    devolucion: Devolucion;
    /** Permiso `almacen.devoluciones.registrar`: solo muestra u oculta los controles (el API vuelve a validar). */
    puedeGestionar: boolean;
}

export interface DevolucionDialogResult {
    recargar: boolean;
    mensaje?: string;
    devolucion?: Devolucion;
}

const MAX_COMENTARIO = 500;

@Component({
    selector: 'app-almacen-devolucion-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatSelectModule
    ],
    templateUrl: './devolucion-dialog.component.html'
})
export class DevolucionDialogComponent {
    private readonly _dialogRef = inject<MatDialogRef<DevolucionDialogComponent, DevolucionDialogResult>>(MatDialogRef);
    private readonly _service = inject(AlmacenService);
    private readonly _data = inject<DevolucionDialogData>(MAT_DIALOG_DATA);

    readonly devolucion: Devolucion = this._data.devolucion;
    readonly destinos: EstatusDestinoDevolucion[] = this._data.puedeGestionar
        ? destinosDevolucion(this._data.devolucion.estatus)
        : [];
    readonly resoluciones: readonly ResolucionDevolucion[] = RESOLUCIONES_DEVOLUCION;
    readonly maxComentario = MAX_COMENTARIO;

    readonly etiquetaEstatus = etiquetaEstatusDevolucion;
    readonly claseEstatus = claseEstatusDevolucion;
    readonly etiquetaMotivo = etiquetaMotivoDevolucion;
    readonly etiquetaResolucion = etiquetaResolucionDevolucion;

    destino: EstatusDestinoDevolucion | null = null;
    resolucion: ResolucionDevolucion | null = null;
    comentario = '';

    enviando = false;
    errorMensaje: string | null = null;

    etiquetaDestino(destino: EstatusDestinoDevolucion): string {
        switch (destino) {
            case 'EnviadaProveedor':
                return 'Marcar como enviada al proveedor';
            case 'Resuelta':
                return 'Marcar como resuelta';
            default:
                return 'Cancelar la devolución';
        }
    }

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
        if (!this.destino) {
            this.errorMensaje = 'Elige el nuevo estatus.';
            return;
        }
        if (this.destino === 'Resuelta' && !this.resolucion) {
            this.errorMensaje = 'Elige la resolución de la devolución.';
            return;
        }
        const comentario = this.comentario.trim();
        if (comentario.length > MAX_COMENTARIO) {
            this.errorMensaje = `El comentario no puede exceder ${MAX_COMENTARIO} caracteres.`;
            return;
        }

        this.errorMensaje = null;
        this.enviando = true;
        const destino = this.destino;
        this._service
            .cambiarEstatusDevolucion(this.devolucion.idDevolucion, {
                estatus: destino,
                resolucion: destino === 'Resuelta' ? this.resolucion : null,
                comentario: comentario === '' ? null : comentario
            })
            .subscribe({
                next: (devolucion) => {
                    this._dialogRef.close({
                        recargar: true,
                        mensaje: `Devolución #${devolucion.idDevolucion} actualizada: ${etiquetaEstatusDevolucion(devolucion.estatus)}.`,
                        devolucion
                    });
                },
                error: (err: unknown) => {
                    const status = (err as { status?: number } | null | undefined)?.status;
                    if (status === 404 || status === 409) {
                        // Otra persona ya la movió (o desapareció): se cierra para que se recargue.
                        this._dialogRef.close({
                            recargar: true,
                            mensaje: mensajeErrorAlmacen(err, 'La devolución cambió mientras la editabas.')
                        });
                        return;
                    }
                    this.enviando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo actualizar la devolución.');
                }
            });
    }
}
