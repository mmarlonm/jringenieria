import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { FiltroPendientesReflejar, PendienteReflejar } from '../almacen.types';
import { MAX_FOLIO_CONTPAQ, mensajeErrorAlmacen } from '../almacen.utils';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from '../motivo-dialog/motivo-dialog.component';

@Component({
    selector: 'app-almacen-pendientes-reflejar',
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
    templateUrl: './pendientes-reflejar.component.html'
})
export class PendientesReflejarComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _router = inject(Router);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    private readonly _sucursalesConocidas = new Map<string, string>();

    pendientes: PendienteReflejar[] = [];
    opcionesSucursal: string[] = [];
    cargando = false;
    /** Falla al cargar el tablero (reemplaza la tabla). */
    errorMensaje: string | null = null;
    /** Falla de una acción (marcar, fechas inválidas): se muestra encima y la tabla se conserva. */
    errorAccion: string | null = null;
    avisoMensaje: string | null = null;

    filtroSucursal = '';
    filtroDesde = '';
    filtroHasta = '';

    /** Permiso `almacen.reflejo.marcar`: solo muestra u oculta el botón (el API vuelve a validar). */
    puedeMarcar = false;
    /** Recepciones con una marca en curso (evita el doble clic). */
    readonly marcando = new Set<number>();

    ngOnInit(): void {
        this._service
            .misPermisos()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (permisos) => (this.puedeMarcar = permisos.reflejo),
                error: () => (this.puedeMarcar = false)
            });
        this._service
            .catalogoAlmacenes(true)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (almacenes) => this._registrarSucursales(almacenes.map((a) => a.sucursal)),
                error: () => {
                    // Sin catálogo se usan las sucursales de las filas cargadas.
                }
            });
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;
        this.errorAccion = null;

        const filtro: FiltroPendientesReflejar = {
            sucursal: this.filtroSucursal.trim() || undefined,
            desde: this.filtroDesde || undefined,
            hasta: this.filtroHasta || undefined
        };

        this._subLista = this._service
            .listarPendientesReflejar(filtro)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (filas) => {
                    this.pendientes = filas;
                    this._registrarSucursales(filas.map((f) => f.sucursal));
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.pendientes = [];
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar las recepciones pendientes.');
                }
            });
    }

    aplicarFiltros(): void {
        if (this.filtroDesde && this.filtroHasta && this.filtroDesde > this.filtroHasta) {
            this.errorAccion = 'La fecha inicial no puede ser posterior a la fecha final.';
            return;
        }
        this.avisoMensaje = null;
        this.cargar();
    }

    limpiarFiltros(): void {
        this.filtroSucursal = '';
        this.filtroDesde = '';
        this.filtroHasta = '';
        this.avisoMensaje = null;
        this.cargar();
    }

    abrirOrden(fila: PendienteReflejar): void {
        void this._router.navigate(['/administration/almacen/orden', fila.idSolicitud]);
    }

    /** Pide el folio de CONTPAQi (opcional) y marca la recepción como reflejada. */
    marcar(fila: PendienteReflejar): void {
        if (this.marcando.has(fila.idRecepcion)) {
            return;
        }
        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(
            MotivoDialogComponent,
            {
                data: {
                    titulo: `Marcar reflejada · ${fila.folioOC}`,
                    descripcion:
                        'Confirma que esta recepción ya se capturó en CONTPAQi. El portal no escribe en CONTPAQi: es una marca manual.',
                    etiqueta: 'Folio de CONTPAQi (opcional)',
                    placeholder: 'Ej. COM-12345',
                    textoConfirmar: 'Marcar reflejada',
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
                this._marcarEnApi(fila, res.texto.trim());
            });
    }

    claseDias(dias: number): string {
        if (dias >= 7) {
            return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300';
        }
        if (dias >= 3) {
            return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
        }
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
    }

    private _marcarEnApi(fila: PendienteReflejar, folio: string): void {
        if (this.marcando.has(fila.idRecepcion)) {
            return;
        }
        this.marcando.add(fila.idRecepcion);
        this.errorAccion = null;

        this._service
            .marcarReflejado(fila.idRecepcion, folio === '' ? null : folio)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: () => {
                    this.marcando.delete(fila.idRecepcion);
                    this.pendientes = this.pendientes.filter((p) => p.idRecepcion !== fila.idRecepcion);
                    this.avisoMensaje = `Recepción #${fila.idRecepcion} marcada como reflejada en CONTPAQi.`;
                },
                error: (err: unknown) => {
                    this.marcando.delete(fila.idRecepcion);
                    const status = (err as { status?: number } | null | undefined)?.status;
                    const mensaje = mensajeErrorAlmacen(err, 'No se pudo marcar la recepción como reflejada.');
                    if (status === 404 || status === 409) {
                        // Otra persona ya la marcó o la anuló: se recarga el tablero.
                        this.cargar();
                    }
                    this.avisoMensaje = null;
                    this.errorAccion = mensaje;
                }
            });
    }

    private _registrarSucursales(valores: ReadonlyArray<string | null | undefined>): void {
        let cambio = false;
        for (const raw of valores) {
            const limpia = raw?.trim();
            if (!limpia) {
                continue;
            }
            const clave = limpia.toLocaleLowerCase('es-MX');
            if (!this._sucursalesConocidas.has(clave)) {
                this._sucursalesConocidas.set(clave, limpia);
                cambio = true;
            }
        }
        if (cambio) {
            this.opcionesSucursal = Array.from(this._sucursalesConocidas.values()).sort((a, b) =>
                a.localeCompare(b, 'es', { sensitivity: 'base' })
            );
        }
    }
}
