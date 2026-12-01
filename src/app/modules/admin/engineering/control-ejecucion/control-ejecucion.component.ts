import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';
import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { EngineeringService, SeguimientoEjecucion } from '../engineering.service';
import { ControlEjecucionDialogComponent } from './control-ejecucion-dialog/control-ejecucion-dialog.component';
import Swal from 'sweetalert2';

@Component({
    selector: 'app-control-ejecucion',
    templateUrl: './control-ejecucion.component.html',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatMenuModule,
        MatSortModule,
        MatTableModule,
        MatTooltipModule,
        MatDialogModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatPaginatorModule,
        MatSelectModule,
        FiltrosColapsablesComponent
    ]
})
export class ControlEjecucionComponent implements OnInit, AfterViewInit {
    displayedColumns: string[] = [
        'idSeguimiento',
        'proyecto',
        'tipoProyecto',
        'solicitudesCompra',
        'oc',
        'montoTotalEstimado',
        'utilidadEsperada',
        'fechas',
        'recursos',
        'riesgoPrioridad',
        'ast',
        'gantt',
        'avanceGantt',
        'imss',
        'adquisicion',
        'construccion',
        'reporte',
        'acciones'
    ];

    /** Suma del total cotizado de los proyectos visibles/filtrados */
    get montoTotalCotizado(): number {
        const data = this.dataSource.filteredData || this.dataSource.data;
        return data.reduce((acc, curr) => acc + (curr.montoTotalEstimado || 0), 0);
    }
    
    dataSource = new MatTableDataSource<SeguimientoEjecucion>();
    showFilters: boolean = true;
    fechaInicio: any = '';
    fechaFin: any = '';
    filtroSearch: string = '';
    filterColumn: string = '';
    filterEmpresa: string = '';   // Filtro dropdown empresa
    filterTipo: string = '';      // Filtro dropdown tipo de proyecto

    /** Lista única de empresas extraída de los datos cargados */
    get empresas(): string[] {
        const raw = this.dataSource.data.map(d => d.empresa || '').filter(Boolean);
        return [...new Set(raw)].sort();
    }

    /** Lista única de tipos de proyecto extraída de los datos cargados */
    get tiposProyecto(): string[] {
        const raw = this.dataSource.data.map(d => d.tipo || '').filter(Boolean);
        return [...new Set(raw)].sort();
    }

    // Listas de estatus
    astOptions = [
        { id: 1, label: 'N/A', color: '#94a3b8' },
        { id: 2, label: 'Pendiente', color: '#f59e0b' },
        { id: 3, label: 'En Corrección', color: '#f97316' },
        { id: 4, label: 'En Proceso', color: '#3b82f6' },
        { id: 5, label: 'Por Aprobación', color: '#8b5cf6' },
        { id: 6, label: 'Enviado y Aprobado', color: '#10b981' }
    ];

    ganttOptions = [
        { id: 1, label: 'N/A', color: '#94a3b8' },
        { id: 2, label: 'Pendiente', color: '#f59e0b' },
        { id: 3, label: 'En Corrección', color: '#f97316' },
        { id: 4, label: 'En Proceso', color: '#3b82f6' },
        { id: 5, label: 'Por Aprobación', color: '#8b5cf6' }
    ];

    imssOptions = [
        { id: 1, label: 'N/A', color: '#94a3b8' },
        { id: 2, label: 'Pendiente', color: '#f59e0b' },
        { id: 3, label: 'En Corrección', color: '#f97316' },
        { id: 4, label: 'En Proceso', color: '#3b82f6' },
        { id: 5, label: 'Por Aprobación', color: '#8b5cf6' },
        { id: 6, label: 'Enviado y Aprobado', color: '#10b981' }
    ];

    adquisicionOptions = [
        { id: 1, label: 'Aprobados', color: '#10b981' },
        { id: 2, label: 'En Aprobación', color: '#8b5cf6' },
        { id: 3, label: 'En Proceso de Compra', color: '#3b82f6' },
        { id: 4, label: 'Adquiridos', color: '#059669' },
        { id: 5, label: 'En Proceso de Llegada', color: '#0ea5e9' },
        { id: 6, label: 'En Paquetería', color: '#f59e0b' }
    ];

    construccionOptions = [
        { id: 1, label: 'Finalizada y Entregada', color: '#10b981' },
        { id: 2, label: 'Detenida', color: '#ef4444' },
        { id: 3, label: 'En Proceso', color: '#3b82f6' },
        { id: 4, label: 'Finalizada por Entregar', color: '#8b5cf6' }
    ];

    reporteOptions = [
        { id: 1, label: 'N/A', color: '#94a3b8' },
        { id: 2, label: 'Pendiente', color: '#f59e0b' },
        { id: 3, label: 'En Corrección', color: '#f97316' },
        { id: 4, label: 'En Proceso', color: '#3b82f6' },
        { id: 5, label: 'En Revisión', color: '#8b5cf6' },
        { id: 6, label: 'Entregado', color: '#10b981' }
    ];

    @ViewChild(MatPaginator) paginator: MatPaginator;
    @ViewChild(MatSort) sort: MatSort;

    constructor(
        private _engineeringService: EngineeringService,
        private _dialog: MatDialog,
        private _router: Router
    ) { }

    ngOnInit(): void {
        this._setupFilterPredicate();

        // Cargar rango de fecha por defecto de localStorage, sino calcular el del mes corriente
        const savedStart = localStorage.getItem('controlEjecucion_fechaInicio');
        const savedEnd = localStorage.getItem('controlEjecucion_fechaFin');

        if (savedStart && savedEnd) {
            this.fechaInicio = new Date(savedStart + 'T00:00:00');
            this.fechaFin = new Date(savedEnd + 'T00:00:00');
        } else {
            const now = new Date();
            const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
            this.fechaInicio = firstDay;
            this.fechaFin = now;
        }

        this.getSeguimientos();
    }

    ngAfterViewInit(): void {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
        this.dataSource.sort = this.sort;
        this._setupFilterPredicate();
    }

    getSeguimientos(): void {
        const start = this.fechaInicio ? (this.fechaInicio instanceof Date ? this.fechaInicio.toISOString().split('T')[0] : this.fechaInicio) : undefined;
        const end = this.fechaFin ? (this.fechaFin instanceof Date ? this.fechaFin.toISOString().split('T')[0] : this.fechaFin) : undefined;

        // Guardar filtros en local storage
        if (start) localStorage.setItem('controlEjecucion_fechaInicio', start);
        if (end) localStorage.setItem('controlEjecucion_fechaFin', end);

        // Obtener el ID de usuario registrado desde localStorage
        const userObjStr = localStorage.getItem('userInformation');
        let idUsuario = 1; // fallback
        if (userObjStr) {
            try {
                const userObj = JSON.parse(userObjStr);
                idUsuario = userObj?.usuario?.usuarioId || userObj?.usuario?.id || 1;
            } catch (e) {
                console.error(e);
            }
        }

        this._engineeringService.getSeguimientosEjecucion(start, end, idUsuario).subscribe({
            next: (data) => {
                this.dataSource.data = data;
                // Re-aplicar filtros combinados después de cargar
                this._applyAllFilters();
            },
            error: (err) => {
                console.error(err);
            }
        });
    }

    toggleFilters(): void {
        this.showFilters = !this.showFilters;
    }

    /** Filtros aplicados (se muestra en la pestaña cuando el panel está subido). */
    get filtrosActivos(): number {
        return [this.filtroSearch, this.filterColumn, this.filterEmpresa, this.filterTipo].filter((f) => !!f).length;
    }

    applyFilter(event: Event): void {
        this.filtroSearch = (event.target as HTMLInputElement).value;
        this._applyAllFilters();
    }

    onFilterColumnChange(): void {
        this._applyAllFilters();
    }

    onFilterEmpresaChange(): void {
        this._applyAllFilters();
    }

    onFilterTipoChange(): void {
        this._applyAllFilters();
    }

    resetFilters(): void {
        this.filtroSearch = '';
        this.filterColumn = '';
        this.filterEmpresa = '';
        this.filterTipo = '';
        this._applyAllFilters();
    }

    /** Dispara el predicate pasando un token con todos los filtros activos */
    private _applyAllFilters(): void {
        // El filter string es solo un trigger; el predicate lee las props del componente
        this.dataSource.filter = JSON.stringify({
            search: this.filtroSearch,
            column: this.filterColumn,
            empresa: this.filterEmpresa,
            tipo: this.filterTipo
        });
    }

    private _setupFilterPredicate(): void {
        this.dataSource.filterPredicate = (data: SeguimientoEjecucion, filter: string) => {
            // Parsear filtros combinados
            let parsed: { search: string; column: string; empresa: string; tipo: string };
            try { parsed = JSON.parse(filter); } catch { return true; }

            const { search, column, empresa: empFilter, tipo: tipoFilter } = parsed;

            // Filtro por empresa (dropdown)
            if (empFilter) {
                if ((data.empresa || '') !== empFilter) return false;
            }

            // Filtro por tipo (dropdown)
            if (tipoFilter) {
                if ((data.tipo || '') !== tipoFilter) return false;
            }

            // Filtro de texto
            if (!search || !search.trim()) return true;
            const s = search.trim().toLowerCase();

            const solicitante = (data.nombreSolicitante || '').toLowerCase();
            const empresa = (data.empresa || '').toLowerCase();
            const actividad = (data.actividad || '').toLowerCase();
            const tituloProyecto = (data.tituloProyecto || '').toLowerCase();
            const oc = (data.ordenCompraFolio || '').toLowerCase();
            const tipo = (data.tipo || '').toLowerCase();
            const id = String(data.idSeguimiento);

            const tieneCompras = data.tieneSolicitudesCompra ? 'solicitud solicitudes compra compras' : 'sin compras';

            if (column) {
                switch (column) {
                    case 'idSeguimiento': return id.includes(s);
                    case 'empresa': return empresa.includes(s);
                    case 'tituloProyecto': return tituloProyecto.includes(s);
                    case 'actividad': return actividad.includes(s);
                    case 'nombreSolicitante': return solicitante.includes(s);
                    case 'ordenCompraFolio': return oc.includes(s);
                    case 'montoTotalEstimado': return data.montoTotalEstimado ? String(data.montoTotalEstimado).includes(s) : false;
                    case 'solicitudesCompra': return tieneCompras.includes(s);
                    default: return false;
                }
            }

            return solicitante.includes(s) ||
                   empresa.includes(s) ||
                   actividad.includes(s) ||
                   tituloProyecto.includes(s) ||
                   oc.includes(s) ||
                   tipo.includes(s) ||
                   tieneCompras.includes(s) ||
                   id.includes(s);
        };
    }

    // ==========================================
    // HELPERS
    // ==========================================
    getEstatusColorClass(estatus: number, list: any[]): string {
        const item = list.find(x => x.id === estatus);
        if(!item) return 'bg-slate-100 text-slate-700 border-slate-200';
        
        switch (item.color) {
            case '#94a3b8': return 'bg-slate-100 text-slate-700 border-slate-200';
            case '#f59e0b': return 'bg-amber-100 text-amber-700 border-amber-200';
            case '#f97316': return 'bg-orange-100 text-orange-700 border-orange-200';
            case '#3b82f6': return 'bg-blue-100 text-blue-700 border-blue-200';
            case '#8b5cf6': return 'bg-purple-100 text-purple-700 border-purple-200';
            case '#10b981': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case '#059669': return 'bg-green-100 text-green-700 border-green-200';
            case '#0ea5e9': return 'bg-sky-100 text-sky-700 border-sky-200';
            case '#ef4444': return 'bg-rose-100 text-rose-700 border-rose-200';
            default: return 'bg-slate-100 text-slate-700 border-slate-200';
        }
    }

    getEstatusName(estatus: number, list: any[]): string {
        const item = list.find(x => x.id === estatus);
        return item ? item.label : 'N/A';
    }

    // ==========================================
    // ACTIONS
    // ==========================================
    editarEjecucion(row: SeguimientoEjecucion): void {
        this._router.navigate(['/engineering/control-ejecucion/editar', row.idSeguimiento]);
    }

    descargarArchivoOC(row: SeguimientoEjecucion): void {
        if (!row.ordenCompraArchivo) return;
        this._engineeringService.descargarArchivoOC(row.idSeguimiento).subscribe({
            next: (res) => {
                if (res && res.data) {
                    const byteCharacters = atob(res.data);
                    const byteNumbers = new Array(byteCharacters.length);
                    for (let i = 0; i < byteCharacters.length; i++) {
                        byteNumbers[i] = byteCharacters.charCodeAt(i);
                    }
                    const byteArray = new Uint8Array(byteNumbers);
                    const blob = new Blob([byteArray], { type: res.contentType });

                    const a = document.createElement('a');
                    const objectUrl = URL.createObjectURL(blob);
                    a.href = objectUrl;
                    a.download = row.ordenCompraArchivo;
                    a.click();
                    URL.revokeObjectURL(objectUrl);
                }
            },
            error: (err) => {
                console.error(err);
                Swal.fire('Error', 'No se pudo descargar el archivo de Orden de Compra.', 'error');
            }
        });
    }

    cambiarEstatus(id: number, campo: string, estatus: number): void {
        this._engineeringService.updateEstatusEjecucionRapido(id, campo, estatus).subscribe({
            next: () => {
                this.getSeguimientos();
                Swal.fire({
                    title: '¡Estatus Actualizado!',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false
                });
            },
            error: (err) => {
                console.error(err);
                Swal.fire('Error', 'No se pudo actualizar el estatus', 'error');
            }
        });
    }

    eliminarSeguimiento(id: number): void {
        Swal.fire({
            title: '¿Eliminar seguimiento?',
            text: 'Esta acción es irreversible y eliminará el registro de seguimiento y ejecución del proyecto.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            reverseButtons: true,
            buttonsStyling: false,
            customClass: {
                confirmButton: 'inline-flex items-center justify-center px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-lg transition-all mx-2',
                cancelButton: 'inline-flex items-center justify-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-500 text-sm font-bold rounded-lg transition-all mx-2'
            }
        }).then((result) => {
            if (result.isConfirmed) {
                this._engineeringService.deleteSeguimiento(id).subscribe({
                    next: () => {
                        this.getSeguimientos();
                        Swal.fire({
                            title: '¡Eliminado!',
                            text: 'El seguimiento fue eliminado correctamente',
                            icon: 'success',
                            timer: 2000,
                            showConfirmButton: false
                        });
                    },
                    error: (err) => {
                        console.error(err);
                        Swal.fire('Error', 'No se pudo eliminar el seguimiento', 'error');
                    }
                });
            }
        });
    }
}
