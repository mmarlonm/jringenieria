import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { Devolucion, EstatusDevolucion, FiltroDevoluciones } from '../almacen.types';
import {
    claseEstatusDevolucion,
    ETIQUETAS_ESTATUS_DEVOLUCION,
    etiquetaEstatusDevolucion,
    etiquetaMotivoDevolucion,
    mensajeErrorAlmacen
} from '../almacen.utils';
import {
    DevolucionDialogComponent,
    DevolucionDialogData,
    DevolucionDialogResult
} from '../devolucion-dialog/devolucion-dialog.component';

const ESTATUS_DEVOLUCION: readonly EstatusDevolucion[] = ['Abierta', 'EnviadaProveedor', 'Resuelta', 'Cancelada'];

@Component({
    selector: 'app-almacen-devoluciones-lista',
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
        MatSelectModule
    ],
    templateUrl: './devoluciones-lista.component.html'
})
export class DevolucionesListaComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;

    readonly opcionesEstatus = ESTATUS_DEVOLUCION.map((valor) => ({
        valor,
        etiqueta: ETIQUETAS_ESTATUS_DEVOLUCION[valor]
    }));
    readonly pageSizeOptions = [10, 25, 50, 100];
    readonly etiquetaEstatus = etiquetaEstatusDevolucion;
    readonly claseEstatus = claseEstatusDevolucion;
    readonly etiquetaMotivo = etiquetaMotivoDevolucion;

    devoluciones: Devolucion[] = [];
    total = 0;
    pagina = 1;
    tam = 25;
    cargando = false;
    errorMensaje: string | null = null;
    avisoMensaje: string | null = null;
    /** `ok` cuando el API confirmó el cambio; `alerta` cuando la devolución ya había cambiado. */
    avisoTipo: 'ok' | 'alerta' = 'ok';

    filtroEstatus: EstatusDevolucion | '' = '';
    filtroProveedor = '';

    /** Permiso `almacen.devoluciones.registrar`: solo muestra u oculta los controles del diálogo. */
    puedeGestionar = false;

    ngOnInit(): void {
        this._service
            .misPermisos()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (permisos) => (this.puedeGestionar = permisos.devoluciones),
                error: () => (this.puedeGestionar = false)
            });
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;

        const filtro: FiltroDevoluciones = {
            estatus: this.filtroEstatus || undefined,
            proveedor: this.filtroProveedor.trim() || undefined,
            pagina: this.pagina,
            tam: this.tam
        };

        this._subLista = this._service
            .listarDevoluciones(filtro)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.devoluciones = res.items;
                    this.total = res.total;
                    this.pagina = res.pagina;
                    this.tam = res.tam;
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.devoluciones = [];
                    this.total = 0;
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar las devoluciones.');
                }
            });
    }

    aplicarFiltros(): void {
        this.pagina = 1;
        this.avisoMensaje = null;
        this.cargar();
    }

    limpiarFiltros(): void {
        this.filtroEstatus = '';
        this.filtroProveedor = '';
        this.pagina = 1;
        this.avisoMensaje = null;
        this.cargar();
    }

    alCambiarPagina(evento: PageEvent): void {
        this.pagina = evento.pageIndex + 1;
        this.tam = evento.pageSize;
        this.cargar();
    }

    abrir(devolucion: Devolucion): void {
        const ref = this._dialog.open<DevolucionDialogComponent, DevolucionDialogData, DevolucionDialogResult>(
            DevolucionDialogComponent,
            {
                data: { devolucion, puedeGestionar: this.puedeGestionar },
                width: '640px',
                maxWidth: '96vw'
            }
        );

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (!res?.recargar) {
                    return;
                }
                this.avisoMensaje = res.mensaje ?? null;
                // Con `devolucion` el API confirmó el cambio; sin ella la devolución ya había cambiado o no existe.
                this.avisoTipo = res.devolucion ? 'ok' : 'alerta';
                this.cargar();
            });
    }
}
