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
import { OcPartida, OrdenDetalle, RecepcionDetalle, RecepcionPartidaDetalle } from '../almacen.types';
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
    CompromisoDialogComponent,
    CompromisoDialogData,
    CompromisoDialogResult
} from '../compromiso-dialog/compromiso-dialog.component';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from '../motivo-dialog/motivo-dialog.component';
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
    accionEnCurso = false;
    sincronizando = false;
    errorMensaje: string | null = null;
    avisoMensaje: string | null = null;
    advertenciasAviso: string[] = [];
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
            this.advertenciasAviso = [];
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
                    this.advertenciasAviso = [];
                    this.avisoTipo = 'alerta';
                    this.avisoMensaje = res.mensaje || 'La orden cambió; se recargó el detalle.';
                    this.cargar(false);
                    return;
                }
                if (res.orden) {
                    this.orden = res.orden;
                    this.advertenciasAviso = [];
                    this.avisoTipo = 'ok';
                    this.avisoMensaje = res.resultado?.idsLineasConExceso.length
                        ? 'Recepción registrada. Hay líneas con exceso pendientes de autorización.'
                        : 'Recepción registrada correctamente.';
                }
            });
    }

    cerrarAviso(): void {
        this.avisoMensaje = null;
        this.advertenciasAviso = [];
    }

    abrirCompromiso(): void {
        if (!this.orden || !this.orden.permisos.compromisos || !this.orden.partidasCopiadas || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<
            CompromisoDialogComponent,
            CompromisoDialogData,
            CompromisoDialogResult
        >(CompromisoDialogComponent, {
            data: { orden: this.orden },
            width: '680px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res) {
                    return;
                }
                if (res.recargar) {
                    this.advertenciasAviso = [];
                    this.avisoTipo = 'alerta';
                    this.avisoMensaje = res.mensaje || 'La orden cambió; se recargó el detalle.';
                    this.cargar(false);
                    return;
                }
                if (res.orden) {
                    this.orden = res.orden;
                    this.advertenciasAviso = [];
                    const baseMsg = res.limpiada
                        ? 'Fecha compromiso limpiada.'
                        : 'Fecha compromiso actualizada.';
                    if (res.omitidas && res.omitidas.length > 0) {
                        const etiquetas = res.omitidas.map((id) => {
                            const p = res.orden?.partidas.find((item) => item.idOcPartida === id);
                            return p ? `#${p.numeroPartida} (${p.codigoProducto})` : `#${id}`;
                        });
                        this.avisoTipo = 'alerta';
                        this.avisoMensaje = `${baseMsg} Se omitieron por estar cerradas las partidas: ${etiquetas.join(', ')}.`;
                    } else {
                        this.avisoTipo = 'ok';
                        this.avisoMensaje = baseMsg;
                    }
                }
            });
    }

    sincronizarPartidas(): void {
        if (!this.orden || !this.orden.permisos.registrar || this.accionEnCurso) {
            return;
        }
        this.accionEnCurso = true;
        this.sincronizando = true;
        this.advertenciasAviso = [];

        this._service
            .sincronizarPartidas(this.orden.idSolicitud)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.accionEnCurso = false;
                    this.sincronizando = false;
                    this.orden = res.orden;
                    this.advertenciasAviso = res.advertencias ?? [];
                    this.avisoTipo = this.advertenciasAviso.length > 0 ? 'alerta' : 'ok';
                    const resumen =
                        res.creadas === 0 && res.actualizadas === 0 && res.retiradas === 0
                            ? 'Sin cambios respecto a CONTPAQi.'
                            : `Creadas: ${res.creadas}, actualizadas: ${res.actualizadas}, retiradas: ${res.retiradas}.`;
                    this.avisoMensaje = `Partidas actualizadas desde CONTPAQi. ${resumen}`;
                },
                error: (err: unknown) => {
                    this.accionEnCurso = false;
                    this.sincronizando = false;
                    this._manejarErrorAccion(err, 'No se pudieron actualizar las partidas desde CONTPAQi.');
                }
            });
    }

    cerrarSaldoPartida(partida: OcPartida): void {
        if (
            !this.orden ||
            !this.orden.permisos.autorizar ||
            partida.cerrada ||
            partida.cantidadPendiente <= 0 ||
            this.accionEnCurso
        ) {
            return;
        }
        const idSolicitud = this.orden.idSolicitud;
        const unidad = partida.unidad ? ` ${partida.unidad}` : '';
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Cerrar saldo · Partida #${partida.numeroPartida}`,
                    descripcion: `Se cerrará el saldo pendiente (${partida.cantidadPendiente}${unidad}) de ${partida.codigoProducto}.`,
                    etiqueta: 'Motivo de cierre',
                    placeholder: 'Explica por qué no llegará el saldo restante',
                    textoConfirmar: 'Cerrar saldo',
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
                this._service
                    .cerrarSaldo(idSolicitud, partida.idOcPartida, res.texto)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (ordenActualizada) => {
                            this.accionEnCurso = false;
                            this.orden = ordenActualizada;
                            this.advertenciasAviso = [];
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = `Saldo de la partida #${partida.numeroPartida} cerrado correctamente.`;
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo cerrar el saldo de la partida.');
                        }
                    });
            });
    }

    reabrirSaldoPartida(partida: OcPartida): void {
        if (!this.orden || !this.orden.permisos.autorizar || !partida.cerrada || this.accionEnCurso) {
            return;
        }
        const idSolicitud = this.orden.idSolicitud;
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Reabrir saldo · Partida #${partida.numeroPartida}`,
                    descripcion: `¿Deseas reabrir el saldo cerrado de ${partida.codigoProducto}? La partida volverá a mostrar su cantidad pendiente.`,
                    textoConfirmar: 'Reabrir saldo',
                    colorConfirmar: 'primary',
                    mostrarCampoTexto: false
                },
                width: '480px',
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
                this._service
                    .reabrirSaldo(idSolicitud, partida.idOcPartida)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (ordenActualizada) => {
                            this.accionEnCurso = false;
                            this.orden = ordenActualizada;
                            this.advertenciasAviso = [];
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = `Saldo de la partida #${partida.numeroPartida} reabierto correctamente.`;
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo reabrir el saldo de la partida.');
                        }
                    });
            });
    }

    protected _manejarErrorAccion(err: unknown, fallback: string): void {
        const status = (err as { status?: number } | null | undefined)?.status;
        if (status === 404) {
            this.volverALista();
            return;
        }
        this.advertenciasAviso = [];
        this.avisoTipo = 'alerta';
        this.avisoMensaje = mensajeErrorAlmacen(err, fallback);
        if (status === 409) {
            this.cargar(false);
        }
    }

    autorizarLineaExceso(recepcion: RecepcionDetalle, linea: RecepcionPartidaDetalle): void {
        if (
            !this.orden ||
            !this.orden.permisos.autorizar ||
            recepcion.anulada ||
            linea.estatus !== 'PendienteAutorizacion' ||
            this.accionEnCurso
        ) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Autorizar exceso · Partida #${linea.numeroPartida}`,
                    descripcion: `Se autorizará el excedente de ${linea.cantidadRecibida} (${linea.codigoProducto}) y se sumará a la cantidad recibida.`,
                    etiqueta: 'Comentario (opcional)',
                    placeholder: 'Agrega un comentario de autorización si lo deseas',
                    textoConfirmar: 'Autorizar exceso',
                    colorConfirmar: 'primary',
                    mostrarCampoTexto: true,
                    requerido: false,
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
                const comentario = res.texto !== '' ? res.texto : null;
                this._service
                    .autorizarLinea(linea.idRecepcionPartida, comentario)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (ordenActualizada) => {
                            this.accionEnCurso = false;
                            this.orden = ordenActualizada;
                            this.advertenciasAviso = [];
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = `Exceso de la partida #${linea.numeroPartida} autorizado correctamente.`;
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo autorizar la línea de exceso.');
                        }
                    });
            });
    }

    rechazarLineaExceso(recepcion: RecepcionDetalle, linea: RecepcionPartidaDetalle): void {
        if (
            !this.orden ||
            !this.orden.permisos.autorizar ||
            recepcion.anulada ||
            linea.estatus !== 'PendienteAutorizacion' ||
            this.accionEnCurso
        ) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Rechazar exceso · Partida #${linea.numeroPartida}`,
                    descripcion: `Se rechazará el excedente de ${linea.cantidadRecibida} (${linea.codigoProducto}) y se creará una devolución por excedente no autorizado.`,
                    etiqueta: 'Motivo de rechazo',
                    placeholder: 'Explica por qué se rechaza este excedente',
                    textoConfirmar: 'Rechazar exceso',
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
                this._service
                    .rechazarLinea(linea.idRecepcionPartida, res.texto)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (resultado) => {
                            this.accionEnCurso = false;
                            this.orden = resultado.orden;
                            this.advertenciasAviso = [];
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = `Exceso rechazado. Se creó la devolución #${resultado.idDevolucion} (Excedente no autorizado).`;
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo rechazar la línea de exceso.');
                        }
                    });
            });
    }

    anularRecepcion(recepcion: RecepcionDetalle): void {
        if (!this.orden || !this.orden.permisos.autorizar || recepcion.anulada || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Anular recepción #${recepcion.idRecepcion}`,
                    descripcion:
                        'La recepción quedará anulada y sus cantidades dejarán de contar. Si tiene devoluciones activas ligadas, primero deberán cancelarse.',
                    etiqueta: 'Motivo de anulación',
                    placeholder: 'Explica por qué se anula esta recepción',
                    textoConfirmar: 'Anular recepción',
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
                this._service
                    .anularRecepcion(recepcion.idRecepcion, res.texto)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (ordenActualizada) => {
                            this.accionEnCurso = false;
                            this.orden = ordenActualizada;
                            this.advertenciasAviso = [];
                            this.avisoTipo = 'ok';
                            this.avisoMensaje = `Recepción #${recepcion.idRecepcion} anulada correctamente.`;
                        },
                        error: (err: unknown) => {
                            this.accionEnCurso = false;
                            this._manejarErrorAccion(err, 'No se pudo anular la recepción.');
                        }
                    });
            });
    }
}
