import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
    Almacen,
    EstadoFisico,
    OcPartida,
    OrdenDetalle,
    RegistrarRecepcionPartidaRequest,
    RegistrarRecepcionRequest,
    ResultadoRegistrarRecepcion
} from '../almacen.types';
import { mensajeErrorAlmacen } from '../almacen.utils';

export interface RegistrarRecepcionDialogData {
    orden: OrdenDetalle;
}

export interface RegistrarRecepcionDialogResult {
    recargar?: boolean;
    mensaje?: string | null;
    orden?: OrdenDetalle;
    resultado?: ResultadoRegistrarRecepcion;
}

export interface LineaRecepcionForm {
    partida: OcPartida;
    cantidadRecibida: number | string | null;
    estadoFisico: EstadoFisico;
    observaciones: string;
}

interface OpcionEstadoFisico {
    valor: EstadoFisico;
    etiqueta: string;
}

const OPCIONES_ESTADO_FISICO: readonly OpcionEstadoFisico[] = [
    { valor: 'Bueno', etiqueta: 'Bueno' },
    { valor: 'Danado', etiqueta: 'Dañado' },
    { valor: 'Incompleto', etiqueta: 'Incompleto' }
];

const MAX_CANTIDAD = 999_999_999;
const HOLGURA_FUTURA_MS = 5 * 60 * 1000;

function tieneMasDeCuatroDecimales(valor: number | string | null | undefined): boolean {
    if (valor === null || valor === undefined || valor === '') {
        return false;
    }
    const texto = String(valor).trim();
    if (texto === '') {
        return false;
    }
    if (/e/i.test(texto)) {
        const num = Number(texto);
        if (!Number.isFinite(num)) {
            return false;
        }
        return Math.abs(Math.round(num * 10000) - num * 10000) > 1e-6;
    }
    const partes = texto.split('.');
    if (partes.length < 2) {
        return false;
    }
    const decimalesSinCeros = partes[1].replace(/0+$/, '');
    return decimalesSinCeros.length > 4;
}

function ahoraParaDatetimeLocal(): string {
    const ahora = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}T${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`;
}

@Component({
    selector: 'app-almacen-registrar-recepcion-dialog',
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
    templateUrl: './registrar-recepcion-dialog.component.html'
})
export class RegistrarRecepcionDialogComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialogRef = inject<MatDialogRef<RegistrarRecepcionDialogComponent, RegistrarRecepcionDialogResult>>(MatDialogRef);
    private readonly _data = inject<RegistrarRecepcionDialogData>(MAT_DIALOG_DATA);
    private readonly _destroyRef = inject(DestroyRef);

    readonly orden: OrdenDetalle = this._data.orden;
    readonly opcionesEstadoFisico = OPCIONES_ESTADO_FISICO;

    almacenes: Almacen[] = [];
    idAlmacen: number | null = null;
    fechaRecepcionLocal = ahoraParaDatetimeLocal();
    facturaReferencia = '';
    observaciones = '';
    lineas: LineaRecepcionForm[] = [];

    enviando = false;
    errorMensaje: string | null = null;

    ngOnInit(): void {
        this.lineas = this.orden.partidas.map((partida) => ({
            partida,
            cantidadRecibida: partida.cerrada ? 0 : partida.cantidadPendiente,
            estadoFisico: 'Bueno',
            observaciones: ''
        }));

        this._service
            .catalogoAlmacenes(true)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (lista) => {
                    this.almacenes = lista;
                },
                error: () => {
                    // Almacén es opcional; no bloquear la captura si el catálogo falla.
                }
            });
    }

    get sinFactura(): boolean {
        return this.facturaReferencia.trim() === '';
    }

    excesoDe(linea: LineaRecepcionForm): number {
        if (linea.partida.cerrada) {
            return 0;
        }
        const cantidad = this._cantidadNumerica(linea.cantidadRecibida);
        if (cantidad === null || cantidad <= linea.partida.cantidadPendiente) {
            return 0;
        }
        return Number((cantidad - linea.partida.cantidadPendiente).toFixed(4));
    }

    requiereObservacion(linea: LineaRecepcionForm): boolean {
        const cantidad = this._cantidadNumerica(linea.cantidadRecibida);
        return cantidad !== null && cantidad > 0 && linea.estadoFisico !== 'Bueno';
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

        const validacion = this._construirCuerpo();
        if ('error' in validacion) {
            this.errorMensaje = validacion.error;
            return;
        }

        this.errorMensaje = null;
        this.enviando = true;

        this._service
            .registrarRecepcion(this.orden.idSolicitud, validacion.cuerpo)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this._dialogRef.close({
                        orden: res.orden,
                        resultado: res
                    });
                },
                error: (err: unknown) => {
                    const status = (err as { status?: number } | null | undefined)?.status;
                    if (status === 409) {
                        this._dialogRef.close({
                            recargar: true,
                            mensaje: mensajeErrorAlmacen(err, 'La orden cambió mientras capturabas la recepción.')
                        });
                        return;
                    }
                    this.enviando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo registrar la recepción.');
                }
            });
    }

    private _construirCuerpo(): { cuerpo: RegistrarRecepcionRequest } | { error: string } {
        const factura = this.facturaReferencia.trim();
        if (factura.length > 100) {
            return { error: 'La referencia de factura no puede exceder 100 caracteres.' };
        }

        const obsGeneral = this.observaciones.trim();
        if (obsGeneral.length > 1000) {
            return { error: 'Las observaciones generales no pueden exceder 1,000 caracteres.' };
        }

        let fechaRecepcionUtc: string | null = null;
        if (this.fechaRecepcionLocal.trim() !== '') {
            const fecha = new Date(this.fechaRecepcionLocal);
            if (Number.isNaN(fecha.getTime())) {
                return { error: 'La fecha y hora de recepción no es válida.' };
            }
            if (fecha.getTime() > Date.now() + HOLGURA_FUTURA_MS) {
                return { error: 'La fecha y hora de recepción no puede ser futura.' };
            }
            fechaRecepcionUtc = fecha.toISOString();
        }

        const partidas: RegistrarRecepcionPartidaRequest[] = [];
        for (const linea of this.lineas) {
            if (linea.partida.cerrada) {
                continue;
            }
            const raw = linea.cantidadRecibida;
            if (raw === null || raw === undefined || raw === '') {
                continue;
            }
            const cantidad = this._cantidadNumerica(raw);
            if (cantidad === null || cantidad < 0) {
                return {
                    error: `La cantidad de la partida #${linea.partida.numeroPartida} debe ser un número válido mayor o igual a cero.`
                };
            }
            if (cantidad === 0) {
                continue;
            }
            if (cantidad > MAX_CANTIDAD) {
                return {
                    error: `La cantidad de la partida #${linea.partida.numeroPartida} no puede superar 999,999,999.`
                };
            }
            if (tieneMasDeCuatroDecimales(raw)) {
                return {
                    error: `La cantidad de la partida #${linea.partida.numeroPartida} no puede tener más de 4 decimales.`
                };
            }
            const obsPartida = linea.observaciones.trim();
            if (linea.estadoFisico !== 'Bueno' && obsPartida === '') {
                return {
                    error: `Las observaciones son obligatorias en la partida #${linea.partida.numeroPartida} cuando el estado físico no es Bueno.`
                };
            }
            if (obsPartida.length > 500) {
                return {
                    error: `Las observaciones de la partida #${linea.partida.numeroPartida} no pueden exceder 500 caracteres.`
                };
            }

            partidas.push({
                idOcPartida: linea.partida.idOcPartida,
                cantidadRecibida: cantidad,
                estadoFisico: linea.estadoFisico,
                observaciones: obsPartida || null
            });
        }

        if (partidas.length === 0) {
            return { error: 'Captura al menos una partida con cantidad mayor a cero.' };
        }

        return {
            cuerpo: {
                idAlmacen: this.idAlmacen,
                fechaRecepcionUtc,
                facturaReferencia: factura || null,
                observaciones: obsGeneral || null,
                partidas
            }
        };
    }

    private _cantidadNumerica(valor: number | string | null | undefined): number | null {
        if (valor === null || valor === undefined || valor === '') {
            return null;
        }
        const n = typeof valor === 'number' ? valor : Number(String(valor).trim());
        return Number.isFinite(n) ? n : null;
    }
}
