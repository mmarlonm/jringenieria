import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { filter } from 'rxjs';
import {
    TablaEscritorioDirective,
    TablaResponsivaComponent,
    TablaTarjetasDirective
} from 'app/shared/components/tabla-responsiva/tabla-responsiva.component';
import {
    TarjetaDatoComponent,
    TarjetaFilaComponent
} from 'app/shared/components/tabla-responsiva/tarjeta-fila.component';
import { AlmacenService } from '../../almacen.service';
import { FacturaDetalle, FacturaOrdenDetalle, VerificacionContpaq } from '../../almacen.types';
import {
    claseEstatusFactura,
    claseTipoFactura,
    etiquetaDiferenciaFactura,
    etiquetaEstatusFactura,
    etiquetaTipoFactura,
    formatearCantidadFactura,
    formatearFechaCalendario,
    formatearFolioFactura,
    formatearImporteFactura,
    mensajeErrorAlmacen
} from '../../almacen.utils';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from '../../motivo-dialog/motivo-dialog.component';

export interface FacturaDetalleDialogData {
    idFactura: number;
    idSolicitudActual?: number | null;
    permisos: {
        facturasRegistrar: boolean;
        facturasRevisar: boolean;
    };
}

export interface FacturaDetalleDialogResult {
    recargar: boolean;
    mensaje?: string;
}

@Component({
    selector: 'app-almacen-factura-detalle-dialog',
    standalone: true,
    imports: [
        CommonModule,
        MatButtonModule,
        MatDialogModule,
        MatIconModule,
        MatProgressSpinnerModule,
        TablaEscritorioDirective,
        TablaResponsivaComponent,
        TablaTarjetasDirective,
        TarjetaDatoComponent,
        TarjetaFilaComponent
    ],
    templateUrl: './factura-detalle-dialog.component.html'
})
export class FacturaDetalleDialogComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _dialogRef = inject<MatDialogRef<FacturaDetalleDialogComponent, FacturaDetalleDialogResult>>(MatDialogRef);
    private readonly _destroyRef = inject(DestroyRef);
    readonly data = inject<FacturaDetalleDialogData>(MAT_DIALOG_DATA);

    readonly formatearFolio = formatearFolioFactura;
    readonly etiquetaTipo = etiquetaTipoFactura;
    readonly claseTipo = claseTipoFactura;
    readonly etiquetaEstatus = etiquetaEstatusFactura;
    readonly claseEstatus = claseEstatusFactura;
    readonly etiquetaDiferencia = etiquetaDiferenciaFactura;
    readonly formatearFecha = formatearFechaCalendario;
    readonly formatearImporte = formatearImporteFactura;
    readonly formatearCantidad = formatearCantidadFactura;

    factura: FacturaDetalle | null = null;
    verificacionContpaq: VerificacionContpaq | null = null;

    cargando = true;
    accionEnCurso = false;
    verificandoContpaq = false;
    descargando: 'xml' | 'pdf' | null = null;
    errorMensaje: string | null = null;
    avisoMensaje: string | null = null;
    avisoTipo: 'ok' | 'alerta' = 'ok';

    private _huboCambios = false;
    private _ultimoMensajeCambio: string | undefined;

    constructor() {
        this._dialogRef.disableClose = true;
        this._dialogRef
            .backdropClick()
            .pipe(takeUntilDestroyed())
            .subscribe(() => this.cerrar());
        this._dialogRef
            .keydownEvents()
            .pipe(
                filter((e) => e.key === 'Escape'),
                takeUntilDestroyed()
            )
            .subscribe(() => this.cerrar());
    }

    get esPorImporte(): boolean {
        return this.factura?.tipo === 'Anticipo' || this.factura?.tipo === 'AjusteImporte';
    }

    get puedeAnular(): boolean {
        return (
            !!this.factura &&
            this.factura.estatus !== 'Anulada' &&
            (this.data.permisos.facturasRevisar || this.data.permisos.facturasRegistrar)
        );
    }

    ngOnInit(): void {
        this._cargar();
    }

    puedeAceptarOrden(orden: FacturaOrdenDetalle): boolean {
        return (
            !!this.factura &&
            this.factura.estatus !== 'Anulada' &&
            this.data.permisos.facturasRevisar &&
            orden.diferencias.length > 0 &&
            !orden.diferenciasAceptadas
        );
    }

    puedeDesligarOrden(): boolean {
        // Con una sola OC desligar dejaría la factura sin ligas: el API pide anularla, así que ni se ofrece.
        return (
            !!this.factura &&
            this.factura.estatus !== 'Anulada' &&
            this.factura.ordenes.length > 1 &&
            this.data.permisos.facturasRegistrar
        );
    }

    cerrar(): void {
        if (this.accionEnCurso || this.descargando !== null) {
            return;
        }
        this._dialogRef.close(
            this._huboCambios ? { recargar: true, mensaje: this._ultimoMensajeCambio } : undefined
        );
    }

    descargar(tipo: 'xml' | 'pdf'): void {
        if (!this.factura || this.descargando !== null) {
            return;
        }
        const folio = this.formatearFolio(this.factura.serie, this.factura.folio, this.factura.uuid);
        this.descargando = tipo;
        this.errorMensaje = null;

        this._service
            .descargarFactura(this.factura.idFactura, tipo)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (blob) => {
                    this.descargando = null;
                    const url = URL.createObjectURL(blob);
                    const enlace = document.createElement('a');
                    enlace.href = url;
                    enlace.download = `factura-${folio}.${tipo}`;
                    enlace.click();
                    // Se suelta después del clic: Safari/iOS a veces cancela la descarga si se hace en el mismo instante.
                    setTimeout(() => URL.revokeObjectURL(url), 0);
                },
                error: (err: unknown) => {
                    this.descargando = null;
                    this.errorMensaje = mensajeErrorAlmacen(err, `No se pudo descargar el archivo ${tipo.toUpperCase()}.`);
                }
            });
    }

    verificarContpaq(): void {
        if (!this.factura || this.verificandoContpaq) {
            return;
        }
        this.verificandoContpaq = true;
        this.errorMensaje = null;

        this._service
            .verificarContpaq(this.factura.idFactura)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.verificandoContpaq = false;
                    this.verificacionContpaq = res;
                },
                error: (err: unknown) => {
                    this.verificandoContpaq = false;
                    this.verificacionContpaq = {
                        disponible: false,
                        mensaje: mensajeErrorAlmacen(err, 'No se pudo consultar CONTPAQi.'),
                        ordenes: []
                    };
                }
            });
    }

    aceptarDiferenciasOrden(orden: FacturaOrdenDetalle): void {
        if (!this.factura || !this.puedeAceptarOrden(orden) || this.accionEnCurso) {
            return;
        }
        const idFactura = this.factura.idFactura;
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Aceptar diferencias · ${orden.folioOC}`,
                    descripcion: `Se aceptarán las diferencias registradas para ${orden.folioOC}.`,
                    etiqueta: 'Motivo de aceptación',
                    placeholder: 'Explica por qué se aceptan las diferencias',
                    textoConfirmar: 'Aceptar diferencias',
                    colorConfirmar: 'primary',
                    mostrarCampoTexto: true,
                    requerido: true,
                    minCaracteres: 5,
                    maxCaracteres: 500
                },
                width: '520px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.confirmado) {
                    return;
                }
                this.accionEnCurso = true;
                this.errorMensaje = null;
                this._service
                    .aceptarDiferencias(idFactura, res.texto, orden.idSolicitud)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: () => {
                            this.accionEnCurso = false;
                            this._huboCambios = true;
                            this._ultimoMensajeCambio = `Diferencias de ${orden.folioOC} aceptadas correctamente.`;
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = this._ultimoMensajeCambio;
                            this._cargar(false);
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudieron aceptar las diferencias.');
                        }
                    });
            });
    }

    desligarOrden(orden: FacturaOrdenDetalle): void {
        if (!this.factura || !this.puedeDesligarOrden() || this.accionEnCurso) {
            return;
        }
        const idFactura = this.factura.idFactura;
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Desligar ${orden.folioOC}`,
                    descripcion: `Se quitarán las ligas (o importe aplicado) de ${orden.folioOC} sin tocar las demás órdenes ligadas a esta factura.`,
                    textoConfirmar: 'Desligar',
                    colorConfirmar: 'warn',
                    mostrarCampoTexto: false
                },
                width: '500px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.confirmado) {
                    return;
                }
                this.accionEnCurso = true;
                this.errorMensaje = null;
                this._service
                    .desligarFactura(orden.idSolicitud, idFactura)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: () => {
                            this.accionEnCurso = false;
                            this._huboCambios = true;
                            this._ultimoMensajeCambio = `Se desligó ${orden.folioOC} de la factura.`;
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = this._ultimoMensajeCambio;
                            this._cargar(false);
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo desligar la orden de la factura.');
                        }
                    });
            });
    }

    anular(): void {
        if (!this.factura || !this.puedeAnular || this.accionEnCurso) {
            return;
        }
        const idFactura = this.factura.idFactura;
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: 'Anular factura',
                    descripcion:
                        'La factura quedará anulada, sus cantidades dejarán de contar y el UUID quedará libre. Los archivos se conservan.',
                    etiqueta: 'Motivo de anulación',
                    placeholder: 'Explica por qué se anula esta factura',
                    textoConfirmar: 'Anular factura',
                    colorConfirmar: 'warn',
                    mostrarCampoTexto: true,
                    requerido: true,
                    minCaracteres: 5,
                    maxCaracteres: 500
                },
                width: '520px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.confirmado) {
                    return;
                }
                this.accionEnCurso = true;
                this.errorMensaje = null;
                this._service
                    .anularFactura(idFactura, res.texto)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: () => {
                            this.accionEnCurso = false;
                            this._huboCambios = true;
                            this._ultimoMensajeCambio = 'Factura anulada correctamente.';
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = this._ultimoMensajeCambio;
                            this._cargar(false);
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo anular la factura.');
                        }
                    });
            });
    }

    private _cargar(limpiarAviso = true): void {
        this.cargando = true;
        if (limpiarAviso) {
            this.errorMensaje = null;
            this.avisoMensaje = null;
        }
        this._service
            .obtenerFactura(this.data.idFactura)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (detalle) => {
                    this.factura = detalle;
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo cargar el detalle de la factura.');
                }
            });
    }

    private _manejarErrorAccion(err: unknown, fallback: string): void {
        const status = (err as { status?: number } | null | undefined)?.status;
        this.errorMensaje = mensajeErrorAlmacen(err, fallback);
        if (status === 409) {
            this._huboCambios = true;
            this._cargar(false);
        }
    }
}
