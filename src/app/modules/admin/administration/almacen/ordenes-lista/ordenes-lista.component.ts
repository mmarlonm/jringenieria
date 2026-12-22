import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { FiltroEstatusOrden, FiltroOrdenes, OrdenResumen } from '../almacen.types';
import { claseEstatusEntrega, etiquetaEstatusEntrega, formatearFechaCalendario, mensajeErrorAlmacen } from '../almacen.utils';

interface OpcionEstatus {
    valor: FiltroEstatusOrden;
    etiqueta: string;
}

const OPCIONES_ESTATUS: readonly OpcionEstatus[] = [
    { valor: 'Pendiente', etiqueta: 'Pendiente' },
    { valor: 'Parcial', etiqueta: 'Parcial' },
    { valor: 'Completa', etiqueta: 'Completa' },
    { valor: 'Vencida', etiqueta: 'Vencida' },
    { valor: 'SinAbrir', etiqueta: 'Sin abrir' }
];

@Component({
    selector: 'app-almacen-ordenes-lista',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatPaginatorModule,
        MatProgressSpinnerModule,
        MatSelectModule
    ],
    templateUrl: './ordenes-lista.component.html'
})
export class OrdenesListaComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _router = inject(Router);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    private readonly _sucursalesConocidas = new Map<string, string>();

    readonly opcionesEstatus = OPCIONES_ESTATUS;
    readonly pageSizeOptions = [10, 25, 50, 100];
    readonly etiquetaEstatus = etiquetaEstatusEntrega;
    readonly claseEstatus = claseEstatusEntrega;
    readonly formatearFecha = formatearFechaCalendario;

    opcionesSucursal: string[] = [];
    ordenes: OrdenResumen[] = [];
    total = 0;
    pagina = 1;
    tam = 25;
    cargando = false;
    errorMensaje: string | null = null;

    filtroTexto = '';
    filtroProveedor = '';
    filtroSucursal = '';
    filtroEstatus: FiltroEstatusOrden | '' = '';
    filtroSinCompromiso = false;
    filtroSinFactura = false;

    ngOnInit(): void {
        this._cargarSucursalesCatalogo();
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorMensaje = null;

        const filtro: FiltroOrdenes = {
            texto: this.filtroTexto.trim() || undefined,
            proveedor: this.filtroProveedor.trim() || undefined,
            sucursal: this.filtroSucursal.trim() || undefined,
            estatus: this.filtroEstatus || undefined,
            sinCompromiso: this.filtroSinCompromiso || undefined,
            sinFactura: this.filtroSinFactura || undefined,
            pagina: this.pagina,
            tam: this.tam
        };

        this._subLista = this._service
            .listarOrdenes(filtro)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.ordenes = res.items;
                    this.total = res.total;
                    this.pagina = res.pagina;
                    this.tam = res.tam;
                    this._registrarSucursales(res.items.map((o) => o.sucursal));
                    this.cargando = false;
                },
                error: (err) => {
                    this.ordenes = [];
                    this.total = 0;
                    this.cargando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar las órdenes de compra.');
                }
            });
    }

    aplicarFiltros(): void {
        this.pagina = 1;
        this.cargar();
    }

    limpiarFiltros(): void {
        this.filtroTexto = '';
        this.filtroProveedor = '';
        this.filtroSucursal = '';
        this.filtroEstatus = '';
        this.filtroSinCompromiso = false;
        this.filtroSinFactura = false;
        this.pagina = 1;
        this.cargar();
    }

    alCambiarPagina(evento: PageEvent): void {
        this.pagina = evento.pageIndex + 1;
        this.tam = evento.pageSize;
        this.cargar();
    }

    abrirOrden(orden: OrdenResumen): void {
        void this._router.navigate(['/administration/almacen/orden', orden.idSolicitud]);
    }

    private _cargarSucursalesCatalogo(): void {
        this._service
            .catalogoAlmacenes(true)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (almacenes) => {
                    this._registrarSucursales(almacenes.map((a) => a.sucursal));
                },
                error: () => {
                    // Si el catálogo falla, no bloquear la lista; se usan las sucursales de las OC cargadas.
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
