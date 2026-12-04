import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';
import {
    CatalogoProspecto,
    CatalogoProspectosCatalogos,
    CatalogoProspectosResumen,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { estadoAlarma, mensajeDeError } from '../catalogo-prospectos.utils';
import { ProspectoFormDialogComponent } from '../dialogs/prospecto-form-dialog.component';

const CATALOGOS_VACIOS: CatalogoProspectosCatalogos = { origenes: [], unidadesNegocio: [], medios: [], estatus: [], diasEntreSeguimientos: 30 };

@Component({
    selector: 'app-catalogo-prospectos-list',
    standalone: true,
    imports: [
        CommonModule, ReactiveFormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
        MatSelectModule, MatSlideToggleModule, MatPaginatorModule, FiltrosColapsablesComponent
    ],
    templateUrl: './catalogo-prospectos-list.component.html'
})
export class CatalogoProspectosListComponent implements OnInit, OnDestroy {
    catalogos = CATALOGOS_VACIOS;
    usuarios: any[] = [];
    resumen: CatalogoProspectosResumen = { activos: 0, vencidos: 0, proximosSieteDias: 0, convertidos: 0, descartados: 0 };
    items: CatalogoProspecto[] = [];
    total = 0;
    page = 1;
    size = 25;
    cargando = false;
    error = '';
    mostrarFiltros = true;

    texto = new FormControl('', { nonNullable: true });
    estatus = new FormControl('Activo', { nonNullable: true });
    asesor = new FormControl<number | null>(null);
    origen = new FormControl('', { nonNullable: true });
    nombreExpo = new FormControl('', { nonNullable: true });
    unidad = new FormControl('', { nonNullable: true });
    soloVencidos = new FormControl(false, { nonNullable: true });

    readonly estadoAlarma = estadoAlarma;
    private readonly destruir$ = new Subject<void>();

    constructor(
        private servicio: CatalogoProspectosService,
        private usersService: UsersService,
        private dialog: MatDialog,
        private router: Router,
        private cdr: ChangeDetectorRef
    ) {}

    /** Cuántos filtros distintos de los de fábrica hay puestos (para la pestañita de filtros). */
    get filtrosActivos(): number {
        return [
            this.texto.value.trim() !== '',
            this.estatus.value !== 'Activo',
            this.asesor.value != null,
            this.origen.value !== '',
            this.nombreExpo.value !== '',
            this.unidad.value !== '',
            this.soloVencidos.value
        ].filter(Boolean).length;
    }

    ngOnInit(): void {
        this.servicio.catalogos().subscribe({ next: (c) => { this.catalogos = c; this.cdr.markForCheck(); } });
        this.usersService.getUsers().subscribe({ next: (u) => { this.usuarios = u || []; this.cdr.markForCheck(); } });

        this.texto.valueChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destruir$)).subscribe(() => this.buscar());
        // La expo solo filtra con origen «Expo»: al cambiar de origen se suelta.
        this.origen.valueChanges.pipe(takeUntil(this.destruir$)).subscribe((o) => {
            if (o !== 'Expo') this.nombreExpo.setValue('', { emitEvent: false });
        });
        [this.estatus, this.asesor, this.origen, this.nombreExpo, this.unidad, this.soloVencidos].forEach((c) =>
            (c as FormControl<any>).valueChanges.pipe(takeUntil(this.destruir$)).subscribe(() => this.buscar())
        );
        this.cargar();
    }

    ngOnDestroy(): void {
        this.destruir$.next();
        this.destruir$.complete();
    }

    buscar(): void {
        this.page = 1;
        this.cargar();
    }

    cargar(): void {
        this.cargando = true;
        this.error = '';
        this.servicio.listar({
            texto: this.texto.value,
            estatus: this.estatus.value,
            asesorUsuarioId: this.asesor.value,
            origen: this.origen.value,
            nombreExpo: this.nombreExpo.value,
            unidadNegocio: this.unidad.value,
            soloVencidos: this.soloVencidos.value,
            page: this.page,
            size: this.size
        }).subscribe({
            next: (r) => {
                this.items = r.items;
                this.total = r.total;
                this.cargando = false;
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.cargando = false;
                this.error = mensajeDeError(err, 'No se pudo cargar el catálogo.');
                this.cdr.markForCheck();
            }
        });
        this.servicio.resumen(this.asesor.value).subscribe({ next: (r) => { this.resumen = r; this.cdr.markForCheck(); } });
    }

    cambiarPagina(e: PageEvent): void {
        this.page = e.pageIndex + 1;
        this.size = e.pageSize;
        this.cargar();
    }

    /** Las tarjetas del resumen filtran la lista al pulsarlas. */
    verVencidos(): void {
        this.estatus.setValue('Activo', { emitEvent: false });
        this.soloVencidos.setValue(true);
    }

    verTodosLosActivos(): void {
        this.soloVencidos.setValue(false, { emitEvent: false });
        this.estatus.setValue('Activo');
    }

    verConvertidos(): void {
        this.soloVencidos.setValue(false, { emitEvent: false });
        this.estatus.setValue('Convertido');
    }

    /** Pulsar una expo del panel muestra sus prospectos (de cualquier estatus). */
    verExpo(nombre: string): void {
        this.mostrarFiltros = true;
        this.soloVencidos.setValue(false, { emitEvent: false });
        this.estatus.setValue('', { emitEvent: false });
        this.origen.setValue('Expo', { emitEvent: false });
        this.nombreExpo.setValue(nombre);
    }

    limpiarFiltros(): void {
        this.texto.setValue('', { emitEvent: false });
        this.asesor.setValue(null, { emitEvent: false });
        this.origen.setValue('', { emitEvent: false });
        this.nombreExpo.setValue('', { emitEvent: false });
        this.unidad.setValue('', { emitEvent: false });
        this.soloVencidos.setValue(false, { emitEvent: false });
        this.estatus.setValue('Activo');
    }

    abrir(p: CatalogoProspecto): void {
        this.router.navigate(['/crm/catalogo-prospectos', p.id]);
    }

    nuevo(): void {
        this.dialog.open(ProspectoFormDialogComponent, {
            width: '720px', maxWidth: '95vw', data: { catalogos: this.catalogos }
        }).afterClosed().subscribe((creado) => {
            if (!creado) return;
            Swal.fire({ icon: 'success', title: 'Prospecto registrado', text: `Primer seguimiento programado para el ${new Date(creado.proximoSeguimiento).toLocaleDateString('es-MX')}.`, timer: 2200, showConfirmButton: false });
            this.router.navigate(['/crm/catalogo-prospectos', creado.id]);
        });
    }

    trackPorId(_: number, p: CatalogoProspecto): number {
        return p.id;
    }
}
