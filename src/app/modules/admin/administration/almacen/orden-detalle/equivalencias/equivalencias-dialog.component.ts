import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subscription, filter } from 'rxjs';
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
import { EquivalenciaCodigo, FiltroEquivalencias } from '../../almacen.types';
import { formatearFechaHoraMexico, mensajeErrorAlmacen } from '../../almacen.utils';

export interface EquivalenciasDialogData {
    /** Solo quien puede registrar facturas puede borrar equivalencias (contrato §6). */
    puedeBorrar: boolean;
}

/**
 * Equivalencias de código: lo que Almacén aprendió al confirmar las ligas de una factura
 * («este código del proveedor es este código de JR»). Se consulta y, con permiso, se borra una equivalencia mala.
 */
@Component({
    selector: 'app-almacen-equivalencias-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatPaginatorModule,
        MatProgressSpinnerModule,
        TablaEscritorioDirective,
        TablaResponsivaComponent,
        TablaTarjetasDirective,
        TarjetaDatoComponent,
        TarjetaFilaComponent
    ],
    templateUrl: './equivalencias-dialog.component.html'
})
export class EquivalenciasDialogComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialogRef = inject<MatDialogRef<EquivalenciasDialogComponent, void>>(MatDialogRef);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    readonly data = inject<EquivalenciasDialogData>(MAT_DIALOG_DATA);

    readonly pageSizeOptions = [10, 25, 50, 100];
    readonly formatearFechaHora = formatearFechaHoraMexico;

    items: EquivalenciaCodigo[] = [];
    total = 0;
    pagina = 1;
    tam = 25;
    cargando = false;
    errorMensaje: string | null = null;

    filtroRfc = '';
    filtroTexto = '';

    /** Equivalencia que está esperando el «sí, borrar». */
    confirmandoId: number | null = null;
    /** Equivalencia cuyo borrado va en camino (evita el doble clic). */
    borrandoId: number | null = null;
    avisoBorrado: string | null = null;
    errorBorrado: string | null = null;

    constructor() {
        // Escape y clic fuera pasan por cerrar(): así no se cierra con un borrado en camino (no se vería si falló).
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

    ngOnInit(): void {
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;

        const filtro: FiltroEquivalencias = {
            rfcEmisor: this.filtroRfc.trim().toUpperCase() || undefined,
            texto: this.filtroTexto.trim() || undefined,
            pagina: this.pagina,
            tam: this.tam
        };

        this._subLista = this._service
            .listarEquivalencias(filtro)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.items = res.items;
                    this.total = res.total;
                    this.pagina = res.pagina;
                    this.tam = res.tam;
                    this.cargando = false;
                    // Otra persona pudo borrar filas y la página pedida ya no existe: sin esto la pantalla quedaría
                    // vacía y sin paginador aunque haya filas en las páginas anteriores.
                    const ultimaPagina = Math.max(1, Math.ceil(res.total / Math.max(1, res.tam)));
                    if (res.items.length === 0 && res.total > 0 && res.pagina > ultimaPagina) {
                        this.pagina = ultimaPagina;
                        this.cargar();
                    }
                },
                error: (err: unknown) => {
                    this.items = [];
                    this.total = 0;
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar las equivalencias de código.');
                }
            });
    }

    buscar(): void {
        if (this.borrandoId !== null) {
            return;
        }
        this._limpiarMensajes();
        this.pagina = 1;
        this.cargar();
    }

    limpiar(): void {
        if (this.borrandoId !== null) {
            return;
        }
        this.filtroRfc = '';
        this.filtroTexto = '';
        this.buscar();
    }

    alCambiarPagina(evento: PageEvent): void {
        if (this.borrandoId !== null) {
            return;
        }
        this._limpiarMensajes();
        this.pagina = evento.pageIndex + 1;
        this.tam = evento.pageSize;
        this.cargar();
    }

    pedirBorrado(equivalencia: EquivalenciaCodigo): void {
        if (!this.data.puedeBorrar || this.borrandoId !== null) {
            return;
        }
        this._limpiarMensajes();
        this.confirmandoId = equivalencia.idEquivalencia;
    }

    cancelarBorrado(): void {
        if (this.borrandoId !== null) {
            return;
        }
        this.confirmandoId = null;
    }

    confirmarBorrado(equivalencia: EquivalenciaCodigo): void {
        if (!this.data.puedeBorrar || this.borrandoId !== null) {
            return;
        }
        this.borrandoId = equivalencia.idEquivalencia;
        this.errorBorrado = null;

        this._service
            .borrarEquivalencia(equivalencia.idEquivalencia)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: () => {
                    this.borrandoId = null;
                    this.confirmandoId = null;
                    this.avisoBorrado = 'Equivalencia borrada.';
                    this._retrocederSiEraLaUnicaFila();
                    this.cargar();
                },
                error: (err: unknown) => {
                    this.borrandoId = null;
                    this.errorBorrado = mensajeErrorAlmacen(err, 'No se pudo borrar la equivalencia.');
                    if ((err as { status?: number } | null)?.status === 404) {
                        // Alguien más ya la borró: se quita de la lista y no queda nada por confirmar.
                        this.confirmandoId = null;
                        this._retrocederSiEraLaUnicaFila();
                        this.cargar();
                    }
                }
            });
    }

    cerrar(): void {
        if (this.borrandoId !== null) {
            return;
        }
        this._dialogRef.close();
    }

    trackPorId(_: number, equivalencia: EquivalenciaCodigo): number {
        return equivalencia.idEquivalencia;
    }

    /** Si se quitó la única fila de una página posterior, esa página ya no existe: se regresa a la anterior. */
    private _retrocederSiEraLaUnicaFila(): void {
        if (this.items.length === 1 && this.pagina > 1) {
            this.pagina -= 1;
        }
    }

    private _limpiarMensajes(): void {
        this.confirmandoId = null;
        this.avisoBorrado = null;
        this.errorBorrado = null;
    }
}
