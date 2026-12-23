import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { AlertasAlmacen, AlmacenPermisos, FiltroEstatusOrden, FiltroOrdenes, OrdenResumen } from '../almacen.types';
import {
    claseEstatusEntrega,
    etiquetaEstatusEntrega,
    formatearFechaCalendario,
    mensajeErrorAlmacen,
    tituloOrigenContpaq
} from '../almacen.utils';
import { DevolucionesListaComponent } from '../devoluciones-lista/devoluciones-lista.component';
import { ImportarOcDialogComponent } from '../importar-oc-dialog/importar-oc-dialog.component';
import { PendientesReflejarComponent } from '../pendientes-reflejar/pendientes-reflejar.component';
import { FacturasPorRevisarComponent } from './facturas-por-revisar/facturas-por-revisar.component';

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

export type TabAlmacen = 'recepciones' | 'devoluciones' | 'pendientes' | 'facturas';

type ClaveAlerta = keyof AlertasAlmacen;

interface TarjetaAlerta {
    clave: ClaveAlerta;
    etiqueta: string;
    icono: string;
    valor: number;
    /** Las que no tienen un filtro o pestaña a donde llevar solo informan. */
    clicable: boolean;
}

const DATOS_ALERTAS: ReadonlyArray<{ clave: ClaveAlerta; etiqueta: string; icono: string; clicable: boolean }> = [
    { clave: 'vencidas', etiqueta: 'Vencidas', icono: 'event_busy', clicable: true },
    { clave: 'sinFechaCompromiso', etiqueta: 'Sin fecha compromiso', icono: 'edit_calendar', clicable: true },
    { clave: 'excesosPorAutorizar', etiqueta: 'Excesos por autorizar', icono: 'priority_high', clicable: false },
    { clave: 'sinFactura', etiqueta: 'Sin factura', icono: 'receipt_long', clicable: true },
    { clave: 'pendientesReflejar', etiqueta: 'Pendientes de reflejar', icono: 'sync_problem', clicable: true },
    { clave: 'devolucionesAbiertas', etiqueta: 'Devoluciones abiertas', icono: 'assignment_return', clicable: true },
    { clave: 'recibidoSinFacturar', etiqueta: 'Recibido sin facturar', icono: 'request_quote', clicable: true },
    { clave: 'facturadoSinRecibir', etiqueta: 'Facturado sin recibir', icono: 'local_shipping', clicable: true },
    { clave: 'facturasPorRevisar', etiqueta: 'Facturas por revisar', icono: 'fact_check', clicable: true }
];

@Component({
    selector: 'app-almacen-ordenes-lista',
    standalone: true,
    imports: [
        CommonModule,
        DevolucionesListaComponent,
        FacturasPorRevisarComponent,
        FormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatPaginatorModule,
        MatProgressSpinnerModule,
        MatSelectModule,
        PendientesReflejarComponent
    ],
    templateUrl: './ordenes-lista.component.html'
})
export class OrdenesListaComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _router = inject(Router);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;
    private _subAlertas?: Subscription;
    private readonly _sucursalesConocidas = new Map<string, string>();

    readonly opcionesEstatus = OPCIONES_ESTATUS;
    readonly pageSizeOptions = [10, 25, 50, 100];
    readonly etiquetaEstatus = etiquetaEstatusEntrega;
    readonly claseEstatus = claseEstatusEntrega;
    readonly formatearFecha = formatearFechaCalendario;
    readonly tituloOrigen = tituloOrigenContpaq;

    tab: TabAlmacen = 'recepciones';
    /** `null` mientras no llegan o si fallaron: sin ellos solo falta el botón de importar. */
    permisos: AlmacenPermisos | null = null;
    /** `null` mientras no llegan o si fallaron: las tarjetas son secundarias y no bloquean la lista. */
    alertas: AlertasAlmacen | null = null;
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
        this._cargarPermisos();
        this.cargarAlertas();
        this.cargar();
    }

    get puedeImportar(): boolean {
        return this.permisos?.importar === true;
    }

    /** Abre el diálogo que trae las OC de CONTPAQi; si se crearon nuevas, recarga la lista y las alertas. */
    abrirImportacion(): void {
        this._dialog
            .open<ImportarOcDialogComponent, void, boolean>(ImportarOcDialogComponent, {
                width: '560px',
                maxWidth: '95vw',
                // Mientras importa, un clic fuera no debe cerrarlo (la importación sigue en el servidor).
                disableClose: true
            })
            .afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((huboNuevas) => {
                if (huboNuevas) {
                    this.cargar();
                    this.cargarAlertas();
                }
            });
    }

    get tarjetasAlerta(): TarjetaAlerta[] {
        const alertas = this.alertas;
        if (!alertas) {
            return [];
        }
        return DATOS_ALERTAS.map((d) => ({ ...d, valor: alertas[d.clave] }));
    }

    cargarAlertas(): void {
        this._subAlertas?.unsubscribe();
        this._subAlertas = this._service
            .obtenerAlertas(this.filtroSucursal.trim() || undefined)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (alertas) => (this.alertas = alertas),
                error: () => (this.alertas = null)
            });
    }

    seleccionarTab(tab: TabAlmacen): void {
        if (this.tab === tab) {
            return;
        }
        this.tab = tab;
        // Lo que se hizo en otra pestaña (marcar, devolver) mueve los conteos.
        this.cargarAlertas();
    }

    /** Lleva a donde se arregla la alerta: un filtro de recepciones o la pestaña que corresponde. */
    abrirAlerta(clave: ClaveAlerta): void {
        switch (clave) {
            case 'pendientesReflejar':
                this.seleccionarTab('pendientes');
                return;
            case 'devolucionesAbiertas':
                this.seleccionarTab('devoluciones');
                return;
            case 'facturasPorRevisar':
                this.seleccionarTab('facturas');
                return;
            case 'recibidoSinFacturar':
            case 'facturadoSinRecibir': {
                // La lista exacta de la alerta vive en Back Orders; se lleva también la sucursal que la tarjeta está contando.
                const queryParams: Record<string, string> = {
                    facturacion: clave === 'recibidoSinFacturar' ? 'RecibidoSinFacturar' : 'FacturadoSinRecibir'
                };
                const sucursal = this.filtroSucursal.trim();
                if (sucursal) {
                    queryParams['sucursal'] = sucursal;
                }
                void this._router.navigate(['/administration/almacen/back-orders'], { queryParams });
                return;
            }
            case 'vencidas':
            case 'sinFechaCompromiso':
            case 'sinFactura':
                this.tab = 'recepciones';
                // Las tarjetas cuentan por sucursal: el texto y el proveedor se quitan para que la lista coincida.
                this.filtroTexto = '';
                this.filtroProveedor = '';
                this.filtroEstatus = clave === 'vencidas' ? 'Vencida' : '';
                this.filtroSinCompromiso = clave === 'sinFechaCompromiso';
                this.filtroSinFactura = clave === 'sinFactura';
                this.aplicarFiltros();
                return;
            default:
                return;
        }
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
        this.cargarAlertas();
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
        this.cargarAlertas();
    }

    alCambiarPagina(evento: PageEvent): void {
        this.pagina = evento.pageIndex + 1;
        this.tam = evento.pageSize;
        this.cargar();
    }

    abrirOrden(orden: OrdenResumen): void {
        void this._router.navigate(['/administration/almacen/orden', orden.idSolicitud]);
    }

    private _cargarPermisos(): void {
        this._service
            .misPermisos()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (permisos) => (this.permisos = permisos),
                error: () => (this.permisos = null)
            });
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
