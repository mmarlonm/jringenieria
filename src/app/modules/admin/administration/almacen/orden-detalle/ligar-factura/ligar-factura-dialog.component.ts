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
import { AlmacenService } from '../../almacen.service';
import {
    FacturaConcepto,
    FacturaDetalle,
    LigarFacturaLigaRequest,
    LigarFacturaRequest,
    OrdenDetalle
} from '../../almacen.types';
import {
    etiquetaTipoFactura,
    formatearCantidadFactura,
    formatearFechaCalendario,
    formatearFolioFactura,
    formatearImporteFactura,
    mensajeErrorAlmacen,
    tieneMasDeSeisDecimales
} from '../../almacen.utils';

export interface LigarFacturaDialogData {
    orden: OrdenDetalle;
    idFactura: number;
}

export interface LigarFacturaDialogResult {
    recargar: boolean;
    factura?: FacturaDetalle;
    mensaje?: string;
}

export interface LineaLigarExistente {
    concepto: FacturaConcepto;
    idOcPartida: number | null;
    cantidad: number | string;
}

const MAX_CANTIDAD = 999_999_999;

@Component({
    selector: 'app-almacen-ligar-factura-dialog',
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
    templateUrl: './ligar-factura-dialog.component.html'
})
export class LigarFacturaDialogComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialogRef = inject<MatDialogRef<LigarFacturaDialogComponent, LigarFacturaDialogResult>>(MatDialogRef);
    private readonly _destroyRef = inject(DestroyRef);
    readonly data = inject<LigarFacturaDialogData>(MAT_DIALOG_DATA);

    readonly orden = this.data.orden;
    readonly etiquetaTipo = etiquetaTipoFactura;
    readonly formatearFolio = formatearFolioFactura;
    readonly formatearFecha = formatearFechaCalendario;
    readonly formatearImporte = formatearImporteFactura;
    readonly formatearCantidad = formatearCantidadFactura;

    factura: FacturaDetalle | null = null;
    lineas: LineaLigarExistente[] = [];
    importeDisponible = 0;
    importeAplicado: number | string = '';

    cargando = true;
    enviando = false;
    errorMensaje: string | null = null;

    get esPorImporte(): boolean {
        return this.factura?.tipo === 'Anticipo' || this.factura?.tipo === 'AjusteImporte';
    }

    ngOnInit(): void {
        this._cargarFactura();
    }

    cancelar(): void {
        if (this.enviando) {
            return;
        }
        this._dialogRef.close();
    }

    guardar(): void {
        if (this.enviando || !this.factura) {
            return;
        }
        this.errorMensaje = null;

        let cuerpo: LigarFacturaRequest;
        if (this.esPorImporte) {
            const monto = this._parseNumero(this.importeAplicado);
            if (monto === null || monto <= 0) {
                this.errorMensaje = 'Captura un importe aplicado mayor a cero.';
                return;
            }
            if (tieneMasDeSeisDecimales(this.importeAplicado)) {
                this.errorMensaje = 'El importe aplicado no puede tener más de 6 decimales.';
                return;
            }
            if (monto > this.importeDisponible) {
                this.errorMensaje = `El importe aplicado no puede exceder el disponible (${this.formatearImporte(this.importeDisponible, this.factura.moneda)}).`;
                return;
            }
            cuerpo = { ligas: [], importeAplicado: monto };
        } else {
            const ligas: LigarFacturaLigaRequest[] = [];
            for (const linea of this.lineas) {
                if (linea.idOcPartida === null) {
                    continue;
                }
                const cant = this._parseNumero(linea.cantidad);
                if (cant === null || cant <= 0) {
                    this.errorMensaje = `Concepto #${linea.concepto.indice}: captura una cantidad mayor a cero.`;
                    return;
                }
                if (tieneMasDeSeisDecimales(linea.cantidad)) {
                    this.errorMensaje = `Concepto #${linea.concepto.indice}: máximo 6 decimales.`;
                    return;
                }
                if (cant > linea.concepto.cantidadDisponible || cant > MAX_CANTIDAD) {
                    this.errorMensaje = `Concepto #${linea.concepto.indice}: la cantidad no puede exceder el disponible (${this.formatearCantidad(linea.concepto.cantidadDisponible)}).`;
                    return;
                }
                ligas.push({
                    idConcepto: linea.concepto.idConcepto,
                    idOcPartida: linea.idOcPartida,
                    cantidad: cant
                });
            }
            if (ligas.length === 0) {
                this.errorMensaje = 'Selecciona una partida de la orden en al menos un concepto disponible.';
                return;
            }
            cuerpo = { ligas, importeAplicado: null };
        }

        this.enviando = true;
        this._service
            .ligarFactura(this.orden.idSolicitud, this.factura.idFactura, cuerpo)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (actualizada) => {
                    this.enviando = false;
                    this._dialogRef.close({
                        recargar: true,
                        factura: actualizada,
                        mensaje: 'Factura ligada a la orden correctamente.'
                    });
                },
                error: (err: unknown) => {
                    this.enviando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo ligar la factura a esta orden.');
                }
            });
    }

    private _cargarFactura(): void {
        this.cargando = true;
        this.errorMensaje = null;
        this._service
            .obtenerFactura(this.data.idFactura)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (detalle) => {
                    this.factura = detalle;
                    if (detalle.tipo === 'Anticipo' || detalle.tipo === 'AjusteImporte') {
                        const aplicado = detalle.ordenes.reduce((acc, o) => acc + (o.importeAplicado ?? 0), 0);
                        this.importeDisponible = Math.max(0, Number((detalle.total - aplicado).toFixed(6)));
                        this.importeAplicado = this.importeDisponible;
                        this.lineas = [];
                    } else {
                        this.lineas = detalle.conceptos
                            .filter((c) => c.cantidadDisponible > 0)
                            .map((concepto) => ({
                                concepto,
                                idOcPartida: null,
                                cantidad: concepto.cantidadDisponible
                            }));
                    }
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo cargar la factura existente.');
                }
            });
    }

    private _parseNumero(valor: number | string | null | undefined): number | null {
        if (valor === null || valor === undefined || valor === '') {
            return null;
        }
        const n = Number(valor);
        return Number.isFinite(n) ? n : null;
    }
}
