import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { BackOrderFila, EstatusEntrega, FiltroBackOrders, FiltroFacturacionBackOrders } from '../almacen.types';
import {
    claseEstatusEntrega,
    etiquetaEstatusEntrega,
    formatearFechaCalendario,
    mensajeErrorAlmacen
} from '../almacen.utils';
import { BackOrdersExcelService } from './back-orders-excel.service';

/** Cuántas filas se pintan por tanda: el API puede mandar hasta 5 000 y no se pintan todas de golpe. */
const FILAS_POR_TANDA = 100;

@Component({
    selector: 'app-almacen-back-orders',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatSelectModule
    ],
    templateUrl: './back-orders.component.html'
})
export class BackOrdersComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _excel = inject(BackOrdersExcelService);
    private readonly _router = inject(Router);
    private readonly _route = inject(ActivatedRoute);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    private readonly _sucursalesConocidas = new Map<string, string>();

    readonly estatusOpciones: readonly EstatusEntrega[] = ['Pendiente', 'Parcial', 'Vencida', 'Completa'];
    /** Las dos alertas de facturación del contrato §7: el filtro trae exactamente las partidas que cuenta cada una. */
    readonly opcionesFacturacion: ReadonlyArray<{ valor: FiltroFacturacionBackOrders; etiqueta: string }> = [
        { valor: 'RecibidoSinFacturar', etiqueta: 'Recibido sin facturar' },
        { valor: 'FacturadoSinRecibir', etiqueta: 'Facturado sin recibir' }
    ];
    readonly etiquetaEstatus = etiquetaEstatusEntrega;
    readonly claseEstatus = claseEstatusEntrega;
    readonly formatearFecha = formatearFechaCalendario;

    filas: BackOrderFila[] = [];
    total = 0;
    /** Cuántas filas se pintan hoy; sube de 100 en 100. */
    visibles = FILAS_POR_TANDA;
    opcionesSucursal: string[] = [];
    cargando = false;
    exportando = false;
    /** true si la última consulta falló (se oculta el estado vacío). */
    errorCarga = false;
    errorMensaje: string | null = null;

    filtroProveedor = '';
    filtroSucursal = '';
    filtroProducto = '';
    filtroDesde = '';
    filtroHasta = '';
    filtroEstatus: EstatusEntrega | '' = '';
    incluirCompletas = false;
    filtroFacturacion: FiltroFacturacionBackOrders | '' = '';

    get filasVisibles(): BackOrderFila[] {
        return this.filas.slice(0, this.visibles);
    }

    get restantes(): number {
        return Math.max(0, this.filas.length - this.visibles);
    }

    ngOnInit(): void {
        this._leerFiltrosDeLaUrl();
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

    aplicarFiltros(): void {
        if (this.filtroDesde && this.filtroHasta && this.filtroDesde > this.filtroHasta) {
            this.errorMensaje = 'La fecha inicial no puede ser posterior a la fecha final.';
            return;
        }
        this.cargar();
    }

    limpiarFiltros(): void {
        this.filtroProveedor = '';
        this.filtroSucursal = '';
        this.filtroProducto = '';
        this.filtroDesde = '';
        this.filtroHasta = '';
        this.filtroEstatus = '';
        this.incluirCompletas = false;
        this.filtroFacturacion = '';
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorCarga = false;
        this.errorMensaje = null;

        this._subLista = this._service
            .listarBackOrders(this._filtro())
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (resultado) => {
                    this.filas = resultado.items;
                    this.total = resultado.total;
                    this.visibles = FILAS_POR_TANDA;
                    this._registrarSucursales(resultado.items.map((f) => f.sucursal));
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.filas = [];
                    this.total = 0;
                    this.cargando = false;
                    this.errorCarga = true;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron cargar los Back Orders.');
                }
            });
    }

    mostrarMas(): void {
        this.visibles += FILAS_POR_TANDA;
    }

    abrirOrden(fila: BackOrderFila): void {
        void this._router.navigate(['/administration/almacen/orden', fila.idSolicitud]);
    }

    /** Exporta TODAS las filas cargadas (no solo las que se alcanzan a ver). */
    async exportar(): Promise<void> {
        if (this.exportando || this.filas.length === 0) {
            return;
        }
        this.exportando = true;
        this.errorMensaje = null;
        try {
            await this._excel.exportar(this.filas);
        } catch {
            this.errorMensaje = 'No se pudo generar el archivo de Excel. Intenta de nuevo con menos filas.';
        } finally {
            this.exportando = false;
        }
    }

    trackPorPartida(_: number, fila: BackOrderFila): number {
        return fila.idOcPartida;
    }

    private _filtro(): FiltroBackOrders {
        const filtro: FiltroBackOrders = {};
        const proveedor = this.filtroProveedor.trim();
        const producto = this.filtroProducto.trim();
        if (proveedor) {
            filtro.proveedor = proveedor;
        }
        if (this.filtroSucursal) {
            filtro.sucursal = this.filtroSucursal;
        }
        if (producto) {
            filtro.producto = producto;
        }
        if (this.filtroDesde) {
            filtro.compromisoDesde = this.filtroDesde;
        }
        if (this.filtroHasta) {
            filtro.compromisoHasta = this.filtroHasta;
        }
        if (this.filtroEstatus) {
            filtro.estatus = this.filtroEstatus;
        }
        // Pedir justamente las «Completas» sería inútil si el API las excluye por omisión.
        filtro.incluirCompletas = this.incluirCompletas || this.filtroEstatus === 'Completa';
        if (this.filtroFacturacion) {
            filtro.facturacion = this.filtroFacturacion;
        }
        return filtro;
    }

    /**
     * Las tarjetas de alertas llevan aquí con `?facturacion=…` (y la sucursal que están contando). El valor viene de la URL:
     * solo se acepta uno de la lista y la sucursal se usa tal cual como filtro de texto (el API la valida).
     */
    private _leerFiltrosDeLaUrl(): void {
        const query = this._route.snapshot.queryParamMap;
        const facturacion = query.get('facturacion');
        const opcion = this.opcionesFacturacion.find((o) => o.valor === facturacion);
        if (opcion) {
            this.filtroFacturacion = opcion.valor;
        }
        const sucursal = (query.get('sucursal') ?? '').trim();
        if (sucursal) {
            this.filtroSucursal = sucursal;
            this._registrarSucursales([sucursal]);
        }
    }

    private _registrarSucursales(sucursales: Array<string | null | undefined>): void {
        for (const s of sucursales) {
            const limpia = (s ?? '').trim();
            if (limpia && !this._sucursalesConocidas.has(limpia.toLowerCase())) {
                this._sucursalesConocidas.set(limpia.toLowerCase(), limpia);
            }
        }
        this.opcionesSucursal = [...this._sucursalesConocidas.values()].sort((a, b) => a.localeCompare(b, 'es'));
    }
}
