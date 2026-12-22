import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle, RecepcionPartidaDetalle } from '../almacen.types';
import {
    claseEstadoFisico,
    claseEstatusEntrega,
    claseEstatusLinea,
    etiquetaEstadoFisico,
    etiquetaEstatusEntrega,
    etiquetaEstatusLinea,
    formatearFechaCalendario,
    mensajeErrorAlmacen
} from '../almacen.utils';

import {
    RegistrarRecepcionDialogComponent,
    RegistrarRecepcionDialogData,
    RegistrarRecepcionDialogResult
} from '../registrar-recepcion/registrar-recepcion-dialog.component';

export interface EntradaHistorialPartida {
    idRecepcion: number;
    fechaRecepcionUtc: string;
    almacenNombre: string | null;
    recibioNombre: string | null;
    recibioUsuarioId: number;
    facturaReferencia: string | null;
    sinFactura: boolean;
    recepcionAnulada: boolean;
    linea: RecepcionPartidaDetalle;
}

@Component({
    selector: 'app-almacen-orden-detalle',
    standalone: true,
    imports: [
        CommonModule,
        MatButtonModule,
        MatDialogModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatTooltipModule
    ],
    templateUrl: './orden-detalle.component.html'
})
export class OrdenDetalleComponent implements OnInit {
    private readonly _route = inject(ActivatedRoute);
    private readonly _router = inject(Router);
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subOrden?: Subscription;

    readonly etiquetaEstatus = etiquetaEstatusEntrega;
    readonly claseEstatus = claseEstatusEntrega;
    readonly formatearFecha = formatearFechaCalendario;
    readonly etiquetaEstadoFisico = etiquetaEstadoFisico;
    readonly claseEstadoFisico = claseEstadoFisico;
    readonly etiquetaEstatusLinea = etiquetaEstatusLinea;
    readonly claseEstatusLinea = claseEstatusLinea;

    idSolicitud = 0;
    orden: OrdenDetalle | null = null;
    cargando = false;
    errorMensaje: string | null = null;
    avisoMensaje: string | null = null;
    avisoTipo: 'ok' | 'alerta' = 'ok';

    private readonly _partidasExpandidas = new Set<number>();

    ngOnInit(): void {
        this._route.paramMap
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((params) => {
                const raw = params.get('idSolicitud');
                const parsed = Number(raw);
                if (!raw || !Number.isInteger(parsed) || parsed <= 0) {
                    this.volverALista();
                    return;
                }
                this.idSolicitud = parsed;
                this._partidasExpandidas.clear();
                this.cargar();
            });
    }

    cargar(limpiarAviso = true): void {
        if (this.idSolicitud <= 0) {
            return;
        }
        this._subOrden?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;
        if (limpiarAviso) {
            this.avisoMensaje = null;
        }

        this._subOrden = this._service
            .obtenerOrden(this.idSolicitud)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (detalle) => {
                    this.orden = detalle;
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    const status = (err as { status?: number } | null | undefined)?.status;
                    this.cargando = false;
                    if (status === 404) {
                        this.volverALista();
                        return;
                    }
                    this.orden = null;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo cargar el detalle de la orden de compra.');
                }
            });
    }

    volverALista(): void {
        void this._router.navigate(['/administration/almacen']);
    }

    alternarHistorial(idOcPartida: number): void {
        if (this._partidasExpandidas.has(idOcPartida)) {
            this._partidasExpandidas.delete(idOcPartida);
        } else {
            this._partidasExpandidas.add(idOcPartida);
        }
    }

    estaExpandida(idOcPartida: number): boolean {
        return this._partidasExpandidas.has(idOcPartida);
    }

    /** Filtra recepciones[].partidas[] en orden cronológico para la partida indicada. */
    historialDePartida(idOcPartida: number): EntradaHistorialPartida[] {
        if (!this.orden) {
            return [];
        }
        const historial: EntradaHistorialPartida[] = [];
        for (const rec of this.orden.recepciones) {
            for (const linea of rec.partidas) {
                if (linea.idOcPartida === idOcPartida) {
                    historial.push({
                        idRecepcion: rec.idRecepcion,
                        fechaRecepcionUtc: rec.fechaRecepcionUtc,
                        almacenNombre: rec.almacen?.nombre ?? null,
                        recibioNombre: rec.recibioNombre,
                        recibioUsuarioId: rec.recibioUsuarioId,
                        facturaReferencia: rec.facturaReferencia,
                        sinFactura: rec.sinFactura,
                        recepcionAnulada: rec.anulada,
                        linea
                    });
                }
            }
        }
        return historial;
    }

    get puedeMostrarRecibir(): boolean {
        return !!this.orden && this.orden.permisos.registrar && this.orden.puedeRecibir && !this.orden.recepcionHeredada;
    }

    abrirRegistrarRecepcion(): void {
        if (!this.orden || !this.puedeMostrarRecibir) {
            return;
        }
        const ref = this._dialog.open<
            RegistrarRecepcionDialogComponent,
            RegistrarRecepcionDialogData,
            RegistrarRecepcionDialogResult
        >(RegistrarRecepcionDialogComponent, {
            data: { orden: this.orden },
            width: '760px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res) {
                    return;
                }
                if (res.recargar) {
                    this.avisoTipo = 'alerta';
                    this.avisoMensaje = res.mensaje || 'La orden cambió; se recargó el detalle.';
                    this.cargar(false);
                    return;
                }
                if (res.orden) {
                    this.orden = res.orden;
                    this.avisoTipo = 'ok';
                    this.avisoMensaje = res.resultado?.idsLineasConExceso.length
                        ? 'Recepción registrada. Hay líneas con exceso pendientes de autorización.'
                        : 'Recepción registrada correctamente.';
                }
            });
    }
}
