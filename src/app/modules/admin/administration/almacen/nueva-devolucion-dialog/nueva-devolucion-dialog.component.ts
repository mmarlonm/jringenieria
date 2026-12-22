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
import {
    Devolucion,
    MotivoDevolucion,
    OcPartida,
    OrdenDetalle,
    RecepcionPartidaDetalle,
    RegistrarDevolucionRequest
} from '../almacen.types';
import {
    etiquetaEstadoFisico,
    etiquetaMotivoDevolucion,
    mensajeErrorAlmacen,
    MOTIVOS_DEVOLUCION_MANUALES,
    tieneMasDeCuatroDecimales
} from '../almacen.utils';

export interface NuevaDevolucionDialogData {
    orden: OrdenDetalle;
    /** Preselecciona la partida (botón «Devolver» de una partida). */
    idOcPartida?: number | null;
    /** Preselecciona la línea de recepción (botón «Devolver» de una línea dañada o incompleta). */
    idRecepcionPartida?: number | null;
}

export interface NuevaDevolucionDialogResult {
    /** true cuando la OC cambió y quien abrió el diálogo debe recargarla. */
    recargar: boolean;
    mensaje?: string;
    devolucion?: Devolucion;
}

export interface LineaDevolvible {
    idRecepcion: number;
    fechaRecepcionUtc: string;
    linea: RecepcionPartidaDetalle;
}

const MAX_DESCRIPCION = 1000;
const MAX_CANTIDAD = 999_999_999;

@Component({
    selector: 'app-almacen-nueva-devolucion-dialog',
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
    templateUrl: './nueva-devolucion-dialog.component.html'
})
export class NuevaDevolucionDialogComponent {
    private readonly _dialogRef =
        inject<MatDialogRef<NuevaDevolucionDialogComponent, NuevaDevolucionDialogResult>>(MatDialogRef);
    private readonly _service = inject(AlmacenService);
    private readonly _data = inject<NuevaDevolucionDialogData>(MAT_DIALOG_DATA);

    readonly orden: OrdenDetalle = this._data.orden;
    readonly motivos: readonly MotivoDevolucion[] = MOTIVOS_DEVOLUCION_MANUALES;
    readonly maxDescripcion = MAX_DESCRIPCION;
    readonly etiquetaMotivo = etiquetaMotivoDevolucion;
    readonly etiquetaEstadoFisico = etiquetaEstadoFisico;

    idOcPartida: number | null = null;
    idRecepcionPartida: number | null = null;
    cantidad: number | string | null = null;
    motivo: MotivoDevolucion = 'Danado';
    descripcion = '';

    enviando = false;
    errorMensaje: string | null = null;

    constructor() {
        const idLinea = this._data.idRecepcionPartida ?? null;
        if (idLinea !== null) {
            const encontrada = this._todasLasLineas().find((l) => l.linea.idRecepcionPartida === idLinea);
            if (encontrada) {
                this.idOcPartida = encontrada.linea.idOcPartida;
                this.idRecepcionPartida = idLinea;
                this._sugerirDesdeLinea(encontrada.linea);
                return;
            }
        }
        const idPartida = this._data.idOcPartida ?? null;
        if (idPartida !== null && this.partidasDisponibles.some((p) => p.idOcPartida === idPartida)) {
            this.idOcPartida = idPartida;
        }
    }

    /** Partidas de las que se puede devolver algo (neta > 0). */
    get partidasDisponibles(): OcPartida[] {
        return this.orden.partidas.filter((p) => p.cantidadNeta > 0);
    }

    get partidaElegida(): OcPartida | null {
        return this.orden.partidas.find((p) => p.idOcPartida === this.idOcPartida) ?? null;
    }

    /** Líneas aceptadas de recepciones no anuladas de la partida elegida. */
    get lineasDisponibles(): LineaDevolvible[] {
        if (this.idOcPartida === null) {
            return [];
        }
        return this._todasLasLineas().filter((l) => l.linea.idOcPartida === this.idOcPartida);
    }

    alCambiarPartida(): void {
        this.idRecepcionPartida = null;
        this.errorMensaje = null;
    }

    alCambiarLinea(): void {
        this.errorMensaje = null;
        const elegida = this.lineasDisponibles.find((l) => l.linea.idRecepcionPartida === this.idRecepcionPartida);
        if (elegida) {
            this._sugerirDesdeLinea(elegida.linea);
        }
    }

    cancelar(): void {
        if (this.enviando) {
            return;
        }
        this._dialogRef.close();
    }

    registrar(): void {
        if (this.enviando) {
            return;
        }
        const armado = this._construirCuerpo();
        if ('error' in armado) {
            this.errorMensaje = armado.error;
            return;
        }

        this.errorMensaje = null;
        this.enviando = true;
        this._service.registrarDevolucion(armado.cuerpo).subscribe({
            next: (devolucion) => {
                this._dialogRef.close({
                    recargar: true,
                    mensaje: `Devolución #${devolucion.idDevolucion} registrada.`,
                    devolucion
                });
            },
            error: (err: unknown) => {
                const status = (err as { status?: number } | null | undefined)?.status;
                if (status === 404 || status === 409) {
                    // La OC cambió (heredada, desaparecida): se recarga con el mensaje del API.
                    this._dialogRef.close({
                        recargar: true,
                        mensaje: mensajeErrorAlmacen(err, 'La orden cambió mientras capturabas la devolución.')
                    });
                    return;
                }
                this.enviando = false;
                this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo registrar la devolución.');
            }
        });
    }

    private _todasLasLineas(): LineaDevolvible[] {
        const lineas: LineaDevolvible[] = [];
        for (const rec of this.orden.recepciones) {
            if (rec.anulada) {
                continue;
            }
            for (const linea of rec.partidas) {
                if (linea.estatus === 'Aceptada') {
                    lineas.push({ idRecepcion: rec.idRecepcion, fechaRecepcionUtc: rec.fechaRecepcionUtc, linea });
                }
            }
        }
        return lineas;
    }

    private _sugerirDesdeLinea(linea: RecepcionPartidaDetalle): void {
        const partida = this.orden.partidas.find((p) => p.idOcPartida === linea.idOcPartida);
        const tope = partida ? partida.cantidadNeta : linea.cantidadRecibida;
        this.cantidad = Math.min(linea.cantidadRecibida, tope);
        if (linea.estadoFisico === 'Danado') {
            this.motivo = 'Danado';
        } else if (linea.estadoFisico === 'Incompleto') {
            this.motivo = 'Otro';
        }
        if (this.descripcion.trim() === '' && linea.observaciones) {
            this.descripcion = linea.observaciones;
        }
    }

    private _construirCuerpo(): { cuerpo: RegistrarDevolucionRequest } | { error: string } {
        const partida = this.partidaElegida;
        if (!partida) {
            return { error: 'Elige la partida a devolver.' };
        }

        const raw = this.cantidad;
        if (raw === null || raw === undefined || String(raw).trim() === '') {
            return { error: 'Captura la cantidad a devolver.' };
        }
        const cantidad = Number(String(raw).trim());
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return { error: 'La cantidad a devolver debe ser un número mayor a cero.' };
        }
        if (cantidad > MAX_CANTIDAD) {
            return { error: 'La cantidad no puede superar 999,999,999.' };
        }
        if (tieneMasDeCuatroDecimales(raw)) {
            return { error: 'La cantidad no puede tener más de 4 decimales.' };
        }
        if (cantidad > partida.cantidadNeta) {
            return {
                error: `La cantidad no puede superar la cantidad neta recibida de la partida (${partida.cantidadNeta}).`
            };
        }

        const descripcion = this.descripcion.trim();
        if (descripcion.length < 5) {
            return { error: 'Describe el motivo con al menos 5 caracteres.' };
        }
        if (descripcion.length > MAX_DESCRIPCION) {
            return { error: `La descripción no puede exceder ${MAX_DESCRIPCION} caracteres.` };
        }

        return {
            cuerpo: {
                idSolicitud: this.orden.idSolicitud,
                idOcPartida: partida.idOcPartida,
                idRecepcionPartida: this.idRecepcionPartida,
                cantidad,
                motivo: this.motivo,
                descripcion
            }
        };
    }
}
