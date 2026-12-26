import { CommonModule } from '@angular/common';
import { Component, DestroyRef, EventEmitter, OnInit, Output, inject } from '@angular/core';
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
import { Observable, Subscription, catchError, of, shareReplay, take, tap } from 'rxjs';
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
import {
    FacturaDetalleDialogComponent,
    FacturaDetalleDialogData,
    FacturaDetalleDialogResult
} from '../../orden-detalle/factura-detalle/factura-detalle-dialog.component';
import { AlmacenPermisos, FacturaResumen, FiltroFacturas } from '../../almacen.types';
import {
    abreviarUuid,
    claseEstatusFactura,
    claseTipoFactura,
    etiquetaEstatusFactura,
    etiquetaTipoFactura,
    formatearFechaCalendario,
    formatearFolioFactura,
    formatearImporteFactura,
    mensajeErrorAlmacen
} from '../../almacen.utils';

@Component({
    selector: 'app-almacen-facturas-por-revisar',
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
        MatSelectModule,
        TablaEscritorioDirective,
        TablaResponsivaComponent,
        TablaTarjetasDirective,
        TarjetaDatoComponent,
        TarjetaFilaComponent
    ],
    templateUrl: './facturas-por-revisar.component.html'
})
export class FacturasPorRevisarComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    private _subAbrir?: Subscription;
    private _permisos$?: Observable<AlmacenPermisos | null>;

    @Output() verFactura = new EventEmitter<FacturaResumen>();

    readonly pageSizeOptions = [10, 25, 50, 100];
    readonly formatearFolio = formatearFolioFactura;
    readonly abreviarUuid = abreviarUuid;
    readonly etiquetaTipo = etiquetaTipoFactura;
    readonly claseTipo = claseTipoFactura;
    readonly etiquetaEstatus = etiquetaEstatusFactura;
    readonly claseEstatus = claseEstatusFactura;
    readonly formatearFecha = formatearFechaCalendario;
    readonly formatearImporte = formatearImporteFactura;

    facturas: FacturaResumen[] = [];
    opcionesSucursal: string[] = [];
    permisos: AlmacenPermisos | null = null;
    total = 0;
    pagina = 1;
    tam = 25;
    cargando = false;
    errorMensaje: string | null = null;

    filtroTexto = '';
    filtroSucursal = '';

    ngOnInit(): void {
        this._cargarSucursales();
        this._cargarPermisos();
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;

        const filtro: FiltroFacturas = {
            estatus: 'PendienteRevision',
            texto: this.filtroTexto.trim() || undefined,
            sucursal: this.filtroSucursal.trim() || undefined,
            pagina: this.pagina,
            tam: this.tam
        };

        this._subLista = this._service
            .listarFacturas(filtro)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.facturas = res.items;
                    this.total = res.total;
                    this.pagina = res.pagina;
                    this.tam = res.tam;
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.facturas = [];
                    this.total = 0;
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar las facturas por revisar.');
                }
            });
    }

    aplicarFiltros(): void {
        this.pagina = 1;
        this.cargar();
    }

    limpiarFiltros(): void {
        this.filtroTexto = '';
        this.filtroSucursal = '';
        this.pagina = 1;
        this.cargar();
    }

    alCambiarPagina(evento: PageEvent): void {
        this.pagina = evento.pageIndex + 1;
        this.tam = evento.pageSize;
        this.cargar();
    }

    abrirDetalle(factura: FacturaResumen): void {
        this.verFactura.emit(factura);
        // Si los permisos todavía no llegan se espera: abrir antes escondería los botones de aceptar/anular/desligar.
        // Un segundo clic antes de que lleguen los permisos reemplaza al primero: se abre un solo diálogo.
        this._subAbrir?.unsubscribe();
        this._subAbrir = (this._permisos$ ?? of(this.permisos))
            .pipe(take(1), takeUntilDestroyed(this._destroyRef))
            .subscribe((permisos) => this._abrirDialogoDetalle(factura, permisos));
    }

    private _abrirDialogoDetalle(factura: FacturaResumen, permisos: AlmacenPermisos | null): void {
        const ref = this._dialog.open<
            FacturaDetalleDialogComponent,
            FacturaDetalleDialogData,
            FacturaDetalleDialogResult
        >(FacturaDetalleDialogComponent, {
            data: {
                idFactura: factura.idFactura,
                idSolicitudActual: null,
                permisos: {
                    facturasRegistrar: permisos?.facturasRegistrar ?? false,
                    facturasRevisar: permisos?.facturasRevisar ?? false
                }
            },
            width: '900px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (res?.recargar) {
                    this.cargar();
                }
            });
    }

    foliosOrdenes(factura: FacturaResumen): string {
        if (!factura.ordenes.length) {
            return '—';
        }
        return factura.ordenes.map((o) => o.folioOC).join(', ');
    }

    trackPorId(_: number, factura: FacturaResumen): number {
        return factura.idFactura;
    }

    private _cargarSucursales(): void {
        this._service
            .sucursalesAlmacen()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (sucursales) => {
                    const mapa = new Map<string, string>();
                    for (const sucursal of sucursales) {
                        const limpia = sucursal?.trim();
                        if (!limpia) {
                            continue;
                        }
                        const clave = limpia.toLocaleLowerCase('es-MX');
                        if (!mapa.has(clave)) {
                            mapa.set(clave, limpia);
                        }
                    }
                    this.opcionesSucursal = Array.from(mapa.values()).sort((a, b) =>
                        a.localeCompare(b, 'es', { sensitivity: 'base' })
                    );
                },
                error: () => {
                    // Si fallan las sucursales, la lista de facturas sigue operando.
                }
            });
    }

    private _cargarPermisos(): void {
        this._permisos$ = this._service.misPermisos().pipe(
            catchError(() => of(null)),
            tap((p) => (this.permisos = p)),
            shareReplay(1)
        );
        this._permisos$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe();
    }
}
