import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { filter } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { ArchivoEvidencia } from '../almacen.types';
import { formatearTamano, mensajeErrorAlmacen, validarArchivoEvidencia } from '../almacen.utils';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from '../motivo-dialog/motivo-dialog.component';

export interface EvidenciaDialogData {
    idRecepcion: number;
    folioOC: string;
    /**
     * Permiso `almacen.recepciones.registrar` y recepción no anulada: solo muestra u oculta subir y eliminar
     * (el API vuelve a validar). Ver la evidencia basta con la vista.
     */
    puedeGestionar: boolean;
}

export interface EvidenciaDialogResult {
    /** Cuántos archivos tiene la recepción al cerrar (para actualizar el contador del detalle). */
    total: number;
    /** La recepción cambió por otra persona (p. ej. se anuló): el detalle debe volver a cargarse. */
    recargarOrden?: boolean;
}

/** Tiempo que se conserva el enlace temporal del archivo abierto en otra pestaña. */
const MS_VIGENCIA_ENLACE = 5 * 60 * 1000;

@Component({
    selector: 'app-almacen-evidencia-dialog',
    standalone: true,
    imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
    templateUrl: './evidencia-dialog.component.html'
})
export class EvidenciaDialogComponent implements OnInit {
    private readonly _dialogRef = inject<MatDialogRef<EvidenciaDialogComponent, EvidenciaDialogResult>>(MatDialogRef);
    private readonly _dialog = inject(MatDialog);
    private readonly _service = inject(AlmacenService);
    private readonly _data = inject<EvidenciaDialogData>(MAT_DIALOG_DATA);

    readonly idRecepcion = this._data.idRecepcion;
    readonly folioOC = this._data.folioOC;
    /** Se apaga si el API responde 409: la recepción ya no admite cambios (p. ej. la anularon). */
    puedeGestionar = this._data.puedeGestionar;

    readonly formatearTamano = formatearTamano;

    archivos: ArchivoEvidencia[] = [];
    cargando = true;
    /** true cuando el último listado llegó bien: solo entonces el total es confiable. */
    private _listadoCorrecto = false;
    /** Subiendo, borrando o bajando un archivo: bloquea los demás controles. */
    procesando = false;
    errorMensaje: string | null = null;
    avisoMensaje: string | null = null;
    /** El API dijo 409: el detalle de la orden quedó viejo y debe recargarse al cerrar. */
    private _recargarOrden = false;

    constructor() {
        // Fuera del botón no se cierra solo: Escape y el fondo pasan por `cerrar()` para devolver el total
        // y no interrumpir una subida.
        this._dialogRef.disableClose = true;
        this._dialogRef
            .backdropClick()
            .pipe(takeUntilDestroyed())
            .subscribe(() => this.cerrar());
        this._dialogRef
            .keydownEvents()
            .pipe(
                filter((evento) => evento.key === 'Escape'),
                takeUntilDestroyed()
            )
            .subscribe(() => this.cerrar());
    }

    ngOnInit(): void {
        this._cargar();
    }

    cerrar(): void {
        if (this.procesando) {
            return;
        }
        if (this._recargarOrden) {
            this._dialogRef.close({ total: this.archivos.length, recargarOrden: true });
            return;
        }
        this._dialogRef.close(this._listadoCorrecto ? { total: this.archivos.length } : undefined);
    }

    /** Se dispara al elegir un archivo o tomar una foto. */
    onArchivoElegido(evento: Event): void {
        const input = evento.target as HTMLInputElement;
        const archivo = input.files?.item(0) ?? null;
        // Se limpia para poder elegir de nuevo el mismo archivo.
        input.value = '';
        if (!archivo || this.procesando || !this.puedeGestionar) {
            return;
        }

        const problema = validarArchivoEvidencia(archivo);
        if (problema) {
            this.errorMensaje = problema;
            this.avisoMensaje = null;
            return;
        }

        this.errorMensaje = null;
        this.avisoMensaje = null;
        this.procesando = true;
        this._service.subirArchivo(this.idRecepcion, archivo).subscribe({
            next: (res) => {
                this.procesando = false;
                this.avisoMensaje = `Se subió «${res.nombre}».`;
                this._cargar();
            },
            error: (err: unknown) => {
                this.procesando = false;
                this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo subir el archivo.');
                this._revisarConflicto(err);
            }
        });
    }

    ver(archivo: ArchivoEvidencia): void {
        if (this.procesando) {
            return;
        }
        this.errorMensaje = null;
        this.avisoMensaje = null;
        this.procesando = true;
        this._service.descargarArchivo(this.idRecepcion, archivo.nombre).subscribe({
            next: (blob) => {
                this.procesando = false;
                const url = URL.createObjectURL(blob);
                const ventana = window.open(url, '_blank');
                if (!ventana) {
                    URL.revokeObjectURL(url);
                    this.errorMensaje = 'El navegador bloqueó la ventana. Permite las ventanas emergentes para ver el archivo.';
                    return;
                }
                setTimeout(() => URL.revokeObjectURL(url), MS_VIGENCIA_ENLACE);
            },
            error: (err: unknown) => {
                this.procesando = false;
                this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo abrir el archivo.');
                if ((err as { status?: number } | null | undefined)?.status === 404) {
                    // Alguien más ya lo borró: se refresca para no mostrar un archivo fantasma.
                    this._cargar();
                }
            }
        });
    }

    eliminar(archivo: ArchivoEvidencia): void {
        if (this.procesando || !this.puedeGestionar) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: 'Eliminar evidencia',
                    descripcion: `Se eliminará «${archivo.nombre}» de la recepción. No se puede deshacer.`,
                    textoConfirmar: 'Eliminar',
                    colorConfirmar: 'warn',
                    mostrarCampoTexto: false
                },
                width: '460px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed().subscribe((resultado) => {
            if (!resultado?.confirmado) {
                return;
            }
            this.errorMensaje = null;
            this.avisoMensaje = null;
            this.procesando = true;
            this._service.eliminarArchivo(this.idRecepcion, archivo.nombre).subscribe({
                next: () => {
                    this.procesando = false;
                    this.avisoMensaje = `Se eliminó «${archivo.nombre}».`;
                    this._cargar();
                },
                error: (err: unknown) => {
                    this.procesando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo eliminar el archivo.');
                    if ((err as { status?: number } | null | undefined)?.status === 404) {
                        // Alguien más ya lo borró: se refresca para no mostrar un archivo fantasma.
                        this._cargar();
                    }
                    this._revisarConflicto(err);
                }
            });
        });
    }

    trackPorNombre(_: number, archivo: ArchivoEvidencia): string {
        return archivo.nombre;
    }

    /** 409 al subir o borrar: la recepción cambió (se anuló); se bloquean los controles y se avisa al detalle. */
    private _revisarConflicto(err: unknown): void {
        if ((err as { status?: number } | null | undefined)?.status === 409) {
            this.puedeGestionar = false;
            this._recargarOrden = true;
        }
    }

    private _cargar(): void {
        this.cargando = true;
        this._service.listarArchivos(this.idRecepcion).subscribe({
            next: (archivos) => {
                this.archivos = archivos;
                this.cargando = false;
                this._listadoCorrecto = true;
            },
            error: (err: unknown) => {
                this.cargando = false;
                this._listadoCorrecto = false;
                this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo consultar la evidencia.');
            }
        });
    }
}
