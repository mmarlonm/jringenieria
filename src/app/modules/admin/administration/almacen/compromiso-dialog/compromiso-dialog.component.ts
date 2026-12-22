import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { AlmacenService } from '../almacen.service';
import { FijarCompromisoRequest, OrdenDetalle } from '../almacen.types';
import { formatearFechaCalendario, hoyCalendarioMexico, mensajeErrorAlmacen } from '../almacen.utils';

export interface CompromisoDialogData {
    orden: OrdenDetalle;
    /** Solo para pruebas; por omisión usa la fecha de hoy en America/Mexico_City. */
    hoy?: string;
}

export interface CompromisoDialogResult {
    recargar?: boolean;
    mensaje?: string | null;
    orden?: OrdenDetalle;
    omitidas?: number[];
    limpiada?: boolean;
}

const REGEX_FECHA_CALENDARIO = /^\d{4}-\d{2}-\d{2}$/;

@Component({
    selector: 'app-almacen-compromiso-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatRadioModule
    ],
    templateUrl: './compromiso-dialog.component.html'
})
export class CompromisoDialogComponent {
    private readonly _service = inject(AlmacenService);
    private readonly _dialogRef = inject<MatDialogRef<CompromisoDialogComponent, CompromisoDialogResult>>(MatDialogRef);
    private readonly _data = inject<CompromisoDialogData>(MAT_DIALOG_DATA);
    private readonly _destroyRef = inject(DestroyRef);

    readonly orden: OrdenDetalle = this._data.orden;
    readonly hoy: string = this._data.hoy ?? hoyCalendarioMexico();
    readonly formatearFecha = formatearFechaCalendario;

    alcance: 'todas' | 'seleccionadas' = 'todas';
    fecha = '';
    observacion = '';
    enviando = false;
    errorMensaje: string | null = null;

    private readonly _seleccionadas = new Set<number>();

    estaSeleccionada(idOcPartida: number): boolean {
        return this._seleccionadas.has(idOcPartida);
    }

    alternarPartida(idOcPartida: number, marcada: boolean): void {
        if (marcada) {
            this._seleccionadas.add(idOcPartida);
        } else {
            this._seleccionadas.delete(idOcPartida);
        }
        this.errorMensaje = null;
    }

    cancelar(): void {
        if (this.enviando) {
            return;
        }
        this._dialogRef.close();
    }

    guardar(): void {
        if (this.enviando) {
            return;
        }

        const fechaLimpia = this.fecha.trim();
        if (!REGEX_FECHA_CALENDARIO.test(fechaLimpia)) {
            this.errorMensaje = 'Selecciona una fecha compromiso válida.';
            return;
        }
        if (fechaLimpia < this.hoy) {
            this.errorMensaje = 'La fecha compromiso no puede ser anterior a hoy.';
            return;
        }

        this._enviar(fechaLimpia);
    }

    limpiar(): void {
        if (this.enviando) {
            return;
        }
        this._enviar(null);
    }

    private _enviar(fecha: string | null): void {
        const obs = this.observacion.trim();
        if (obs.length > 300) {
            this.errorMensaje = 'La observación no puede exceder 300 caracteres.';
            return;
        }

        let idsOcPartida: number[] | null = null;
        if (this.alcance === 'seleccionadas') {
            if (this._seleccionadas.size === 0) {
                this.errorMensaje = 'Selecciona al menos una partida.';
                return;
            }
            idsOcPartida = this.orden.partidas
                .filter((p) => this._seleccionadas.has(p.idOcPartida))
                .map((p) => p.idOcPartida);
        }

        const cuerpo: FijarCompromisoRequest = {
            fecha,
            idsOcPartida,
            observacion: obs || null
        };

        this.errorMensaje = null;
        this.enviando = true;

        this._service
            .fijarCompromiso(this.orden.idSolicitud, cuerpo)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this._dialogRef.close({
                        orden: res.orden,
                        omitidas: res.omitidas,
                        limpiada: fecha === null
                    });
                },
                error: (err: unknown) => {
                    const status = (err as { status?: number } | null | undefined)?.status;
                    if (status === 409) {
                        this._dialogRef.close({
                            recargar: true,
                            mensaje: mensajeErrorAlmacen(err, 'La orden cambió mientras actualizabas el compromiso.')
                        });
                        return;
                    }
                    this.enviando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo actualizar la fecha compromiso.');
                }
            });
    }
}
