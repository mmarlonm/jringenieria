import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { Devolucion, FacturaResumen, OcPartida, OrdenDetalle, RecepcionDetalle, RecepcionPartidaDetalle } from '../almacen.types';
import {
    claseEstadoFisico,
    claseEstatusDevolucion,
    claseEstatusEntrega,
    claseEstatusFacturacion,
    claseEstatusLinea,
    etiquetaEstadoFisico,
    etiquetaEstatusDevolucion,
    etiquetaEstatusEntrega,
    etiquetaEstatusFacturacion,
    etiquetaEstatusLinea,
    etiquetaMotivoDevolucion,
    formatearFechaCalendario,
    tituloOrigenContpaq,
    MAX_FOLIO_CONTPAQ,
    mensajeErrorAlmacen
} from '../almacen.utils';
import {
    CompromisoDialogComponent,
    CompromisoDialogData,
    CompromisoDialogResult
} from '../compromiso-dialog/compromiso-dialog.component';
import {
    DevolucionDialogComponent,
    DevolucionDialogData,
    DevolucionDialogResult
} from '../devolucion-dialog/devolucion-dialog.component';
import {
    EvidenciaDialogComponent,
    EvidenciaDialogData,
    EvidenciaDialogResult
} from '../evidencia-dialog/evidencia-dialog.component';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from '../motivo-dialog/motivo-dialog.component';
import {
    NuevaDevolucionDialogComponent,
    NuevaDevolucionDialogData,
    NuevaDevolucionDialogResult
} from '../nueva-devolucion-dialog/nueva-devolucion-dialog.component';
import {
    RegistrarRecepcionDialogComponent,
    RegistrarRecepcionDialogData,
    RegistrarRecepcionDialogResult
} from '../registrar-recepcion/registrar-recepcion-dialog.component';
import {
    EquivalenciasDialogComponent,
    EquivalenciasDialogData
} from './equivalencias/equivalencias-dialog.component';
import {
    CargarFacturaDialogComponent,
    CargarFacturaDialogData,
    CargarFacturaDialogResult
} from './cargar-factura/cargar-factura-dialog.component';
import {
    FacturaDetalleDialogComponent,
    FacturaDetalleDialogData,
    FacturaDetalleDialogResult
} from './factura-detalle/factura-detalle-dialog.component';
import { FacturasTabComponent } from './facturas-tab/facturas-tab.component';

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
        FacturasTabComponent,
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
    readonly etiquetaFacturacion = etiquetaEstatusFacturacion;
    readonly claseFacturacion = claseEstatusFacturacion;
    readonly formatearFecha = formatearFechaCalendario;
    readonly tituloOrigen = tituloOrigenContpaq;
    readonly etiquetaEstadoFisico = etiquetaEstadoFisico;
    readonly claseEstadoFisico = claseEstadoFisico;
    readonly etiquetaEstatusLinea = etiquetaEstatusLinea;
    readonly claseEstatusLinea = claseEstatusLinea;
    readonly etiquetaEstatusDevolucion = etiquetaEstatusDevolucion;
    readonly claseEstatusDevolucion = claseEstatusDevolucion;
    readonly etiquetaMotivoDevolucion = etiquetaMotivoDevolucion;

    idSolicitud = 0;
    orden: OrdenDetalle | null = null;
    tabDetalle: 'recepciones' | 'facturas' = 'recepciones';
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

    /** Permiso `almacen.devoluciones.registrar` + OC con partidas, sin recepción heredada y con algo neto que devolver. */
    get puedeRegistrarDevolucion(): boolean {
        return (
            !!this.orden &&
            this.orden.permisos.devoluciones &&
            this.orden.partidasCopiadas &&
            !this.orden.recepcionHeredada &&
            this.orden.partidas.some((p) => p.cantidadNeta > 0)
        );
    }

    /** «Devolver» se ofrece en líneas aceptadas con estado físico dañado o incompleto de recepciones vigentes. */
    puedeDevolverLinea(rec: RecepcionDetalle, linea: RecepcionPartidaDetalle): boolean {
        if (!this.puedeRegistrarDevolucion || rec.anulada || linea.estatus !== 'Aceptada' || linea.estadoFisico === 'Bueno') {
            return false;
        }
        const partida = this.orden?.partidas.find((p) => p.idOcPartida === linea.idOcPartida);
        return !!partida && partida.cantidadNeta > 0;
    }

    /** La recepción recién registrada trae líneas con daño o incompletas que se pueden devolver desde el detalle. */
    private _hayLineasDevolvibles(idRecepcion: number | undefined): boolean {
        const rec = this.orden?.recepciones.find((r) => r.idRecepcion === idRecepcion);
        return !!rec && rec.partidas.some((linea) => this.puedeDevolverLinea(rec, linea));
    }

    abrirNuevaDevolucion(idOcPartida?: number, idRecepcionPartida?: number): void {
        if (!this.orden || !this.puedeRegistrarDevolucion || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<
            NuevaDevolucionDialogComponent,
            NuevaDevolucionDialogData,
            NuevaDevolucionDialogResult
        >(NuevaDevolucionDialogComponent, {
            data: { orden: this.orden, idOcPartida: idOcPartida ?? null, idRecepcionPartida: idRecepcionPartida ?? null },
            width: '680px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => this._trasDevolucion(res));
    }

    abrirDevolucion(devolucion: Devolucion): void {
        if (!this.orden) {
            return;
        }
        const ref = this._dialog.open<DevolucionDialogComponent, DevolucionDialogData, DevolucionDialogResult>(
            DevolucionDialogComponent,
            {
                data: { devolucion, puedeGestionar: this.orden.permisos.devoluciones },
                width: '640px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => this._trasDevolucion(res));
    }

    private _trasDevolucion(res: { recargar: boolean; mensaje?: string; devolucion?: Devolucion } | undefined): void {
        if (!res?.recargar) {
            return;
        }
        this.advertenciasAviso = [];
        // Con `devolucion` el API confirmó el guardado; sin ella la orden cambió y solo se recarga.
        this.avisoTipo = res.devolucion ? 'ok' : 'alerta';
        this.avisoMensaje = res.mensaje || 'La orden cambió; se recargó el detalle.';
        this.cargar(false);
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
                    const base = res.resultado?.idsLineasConExceso.length
                        ? 'Recepción registrada. Hay líneas con exceso pendientes de autorización.'
                        : 'Recepción registrada correctamente.';
                    this.avisoMensaje = this._hayLineasDevolvibles(res.resultado?.idRecepcion)
                        ? `${base} Hay líneas dañadas o incompletas: usa «Devolver» en la línea si se regresa al proveedor.`
                        : base;
                }
            });
    }

    cerrarAviso(): void {
        this.avisoMensaje = null;
        this.advertenciasAviso = [];
    }

    seleccionarTabDetalle(tab: 'recepciones' | 'facturas'): void {
        this.tabDetalle = tab;
    }

    abrirCargarFactura(): void {
        if (!this.orden || !this.orden.permisos.facturasRegistrar || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<
            CargarFacturaDialogComponent,
            CargarFacturaDialogData,
            CargarFacturaDialogResult
        >(CargarFacturaDialogComponent, {
            data: { orden: this.orden },
            width: '820px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.recargar) {
                    return;
                }
                this.advertenciasAviso = [];
                this.avisoTipo = 'ok';
                this.avisoMensaje = res.mensaje || 'Factura registrada correctamente.';
                this.cargar(false);
            });
    }

    abrirEquivalencias(): void {
        if (!this.orden) {
            return;
        }
        this._dialog.open<EquivalenciasDialogComponent, EquivalenciasDialogData, void>(EquivalenciasDialogComponent, {
            data: { puedeBorrar: this.orden.permisos.facturasRegistrar },
            width: '900px',
            maxWidth: '96vw'
        });
    }

    abrirDetalleFactura(factura: FacturaResumen): void {
        if (!this.orden || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<
            FacturaDetalleDialogComponent,
            FacturaDetalleDialogData,
            FacturaDetalleDialogResult
        >(FacturaDetalleDialogComponent, {
            data: {
                idFactura: factura.idFactura,
                idSolicitudActual: this.orden.idSolicitud,
                permisos: {
                    facturasRegistrar: this.orden.permisos.facturasRegistrar,
                    facturasRevisar: this.orden.permisos.facturasRevisar
                }
            },
            width: '900px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.recargar) {
                    return;
                }
                this.advertenciasAviso = [];
                this.avisoTipo = 'ok';
                this.avisoMensaje = res.mensaje || 'Factura actualizada correctamente.';
                this.cargar(false);
            });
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

    /** Abre la evidencia (fotos y PDF) de una recepción. Subir y borrar exigen permiso y recepción vigente; ver, no. */
    abrirEvidencia(rec: RecepcionDetalle): void {
        if (!this.orden) {
            return;
        }
        const ref = this._dialog.open<EvidenciaDialogComponent, EvidenciaDialogData, EvidenciaDialogResult>(
            EvidenciaDialogComponent,
            {
                data: {
                    idRecepcion: rec.idRecepcion,
                    folioOC: this.orden.folioOC,
                    puedeGestionar: this.orden.permisos.registrar && !rec.anulada
                },
                width: '640px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed().subscribe((resultado) => {
            if (resultado) {
                rec.archivosCount = resultado.total;
                if (resultado.recargarOrden) {
                    this.advertenciasAviso = [];
                    this.avisoTipo = 'alerta';
                    this.avisoMensaje = 'La recepción cambió mientras se gestionaba su evidencia; se actualizó la orden.';
                    this.cargar(false);
                }
            }
        });
    }

    /** Permiso `almacen.reflejo.marcar`: se ofrece en recepciones vigentes que aún no figuran como reflejadas. */
    puedeMarcarReflejada(rec: RecepcionDetalle): boolean {
        return !!this.orden && this.orden.permisos.reflejo && !rec.anulada && !rec.reflejadoContpaq;
    }

    /** Quitar la marca solo aplica a recepciones vigentes que ya figuran como reflejadas. */
    puedeDesmarcarReflejada(rec: RecepcionDetalle): boolean {
        return !!this.orden && this.orden.permisos.reflejo && !rec.anulada && rec.reflejadoContpaq;
    }

    /** Pide el folio de CONTPAQi (opcional, máx. 50) y marca la recepción como reflejada. */
    marcarReflejada(recepcion: RecepcionDetalle): void {
        if (!this.puedeMarcarReflejada(recepcion) || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Marcar reflejada · Recepción #${recepcion.idRecepcion}`,
                    descripcion:
                        'Confirma que esta recepción ya se capturó en CONTPAQi. El portal no escribe en CONTPAQi: es una marca manual.',
                    etiqueta: 'Folio de CONTPAQi (opcional)',
                    placeholder: 'Ej. COM-12345',
                    textoConfirmar: 'Marcar reflejada',
                    mostrarCampoTexto: true,
                    requerido: false,
                    maxCaracteres: MAX_FOLIO_CONTPAQ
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
                const folio = res.texto.trim();
                this._cambiarReflejo(
                    this._service.marcarReflejado(recepcion.idRecepcion, folio === '' ? null : folio),
                    `Recepción #${recepcion.idRecepcion} marcada como reflejada en CONTPAQi.`,
                    'No se pudo marcar la recepción como reflejada.'
                );
            });
    }

    /** Pide confirmación y quita la marca de reflejo (el folio y la fecha se limpian en el API). */
    desmarcarReflejada(recepcion: RecepcionDetalle): void {
        if (!this.puedeDesmarcarReflejada(recepcion) || this.accionEnCurso) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Desmarcar reflejada · Recepción #${recepcion.idRecepcion}`,
                    descripcion:
                        'La recepción volverá a figurar como pendiente de reflejar en CONTPAQi y se borrará el folio capturado.',
                    textoConfirmar: 'Desmarcar',
                    colorConfirmar: 'warn',
                    mostrarCampoTexto: false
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
                this._cambiarReflejo(
                    this._service.desmarcarReflejado(recepcion.idRecepcion),
                    `Recepción #${recepcion.idRecepcion} desmarcada: ya no figura como reflejada en CONTPAQi.`,
                    'No se pudo quitar la marca de reflejo.'
                );
            });
    }

    /** Aplica la recepción devuelta por el API en su lugar, sin recargar toda la orden. */
    private _cambiarReflejo(peticion: Observable<RecepcionDetalle>, exito: string, fallo: string): void {
        this.accionEnCurso = true;
        peticion.pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
            next: (actualizada) => {
                this.accionEnCurso = false;
                if (this.orden) {
                    this.orden = {
                        ...this.orden,
                        recepciones: this.orden.recepciones.map((r) =>
                            r.idRecepcion === actualizada.idRecepcion ? actualizada : r
                        )
                    };
                }
                this.advertenciasAviso = [];
                this.avisoTipo = 'ok';
                this.avisoMensaje = exito;
            },
            error: (err: unknown) => {
                this.accionEnCurso = false;
                this._manejarErrorAccion(err, fallo);
            }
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
