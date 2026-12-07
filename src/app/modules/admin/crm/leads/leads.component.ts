import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { LeadsService, Lead, UpdateLeadDto, LeadKpi } from './leads.service';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import { LeadDialogComponent } from './lead-dialog/lead-dialog.component';
import { LeadSeguimientoDialogComponent } from './lead-seguimiento-dialog/lead-seguimiento-dialog.component';
import { LeadVerDialogComponent } from './lead-ver-dialog/lead-ver-dialog.component';
import { Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
    MatButtonToggleModule,
    MatSnackBarModule,
    MatDatepickerModule,
    MatNativeDateModule,
    FiltrosColapsablesComponent
  ],
  templateUrl: './leads.component.html',
  styles: [`
    :host {
      display: flex;
      flex: 1 1 auto;
      width: 100%;
    }
    @media (min-width: 768px) {
      .kanban-col {
        min-height: 500px;
      }
    }
    .sla-alert {
      border: 2px solid #ef4444 !important;
      background-color: #fef2f2 !important;
      animation: pulse-red 2s infinite;
    }
    .dark .sla-alert {
      background-color: rgba(239, 68, 68, 0.1) !important;
    }
    @keyframes pulse-red {
      0% {
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
      }
      70% {
        box-shadow: 0 0 0 8px rgba(239, 68, 68, 0);
      }
      100% {
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
      }
    }
  `]
})
export class LeadsComponent implements OnInit {
  leads: Lead[] = [];
  filteredLeads: Lead[] = [];
  users: any[] = [];
  viewMode: 'kanban' | 'list' = 'kanban';
  kpis: LeadKpi = {
    tasaConversion: 0,
    totalLeads: 0,
    leadsConvertidos: 0,
    tiempoPromedioContactoHoras: 0,
    distribucionPorFuente: [],
    totalDescartados: 0,
    descartadosConMotivo: 0,
    porcentajeDescartesConMotivo: 100
  };
  mostrarDistribucion = false;

  get topFuente(): string {
    if (!this.kpis.distribucionPorFuente || this.kpis.distribucionPorFuente.length === 0) {
      return 'Sin datos';
    }
    const top = this.kpis.distribucionPorFuente[0];
    return `${top.fuente} (${top.porcentaje}%)`;
  }

  toggleDistribucion(): void {
    this.mostrarDistribucion = !this.mostrarDistribucion;
  }

  // Filters
  searchControl = new FormControl('');
  fuenteControl = new FormControl('Todos');
  sucursalControl = new FormControl('Todos');
  agenteControl = new FormControl('Todos');
  fechaControl = new FormControl<Date | null>(null);
  mostrarFiltros = true;

  /** Filtros aplicados (se ve en la pestañita cuando el panel está oculto). */
  get filtrosActivos(): number {
    return [
      (this.searchControl.value || '').trim() !== '',
      this.fuenteControl.value !== 'Todos',
      this.sucursalControl.value !== 'Todos',
      this.agenteControl.value !== 'Todos',
      !!this.fechaControl.value
    ].filter(Boolean).length;
  }

  displayedColumns = [
    'id', 'nombreContacto', 'empresa', 'telefono', 'email', 
    'fuenteLead', 'sucursalQueRecibe', 'fechaRegistro', 'estatus', 'acciones'
  ];

  constructor(
    private leadsService: LeadsService,
    private usersService: UsersService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadLeads();
    this.loadUsers();

    // Listen to filters changes
    this.searchControl.valueChanges.pipe(debounceTime(200)).subscribe(() => this.applyFilters());
    this.fuenteControl.valueChanges.subscribe(() => this.applyFilters());
    this.sucursalControl.valueChanges.subscribe(() => this.applyFilters());
    this.agenteControl.valueChanges.subscribe(() => this.applyFilters());
    this.fechaControl.valueChanges.subscribe(() => this.applyFilters());
  }

  loadLeads(): void {
    this.leadsService.getLeads().subscribe({
      next: (data) => {
        this.leads = data;
        this.applyFilters(); // también recarga los KPIs con lo que queda a la vista
        this.cdr.markForCheck();
      },
      error: () => this.showSnackBar('Error al cargar leads', 'Cerrar', 'bg-red-600 text-white')
    });
  }

  private _kpisSub?: Subscription;

  /** KPIs generales sin filtros; con filtros, solo con los leads que quedan a la vista. */
  loadKpis(): void {
    this._kpisSub?.unsubscribe();
    const peticion = this.filtrosActivos === 0
      ? this.leadsService.getIndicadoresLeads()
      : this.leadsService.getIndicadoresLeadsFiltrados(this.filteredLeads.map(l => l.id));
    // Si el cálculo falla (p. ej. API sin actualizar) se conservan los KPIs que ya había.
    this._kpisSub = peticion.subscribe({
      next: (data) => {
        this.kpis = data;
        this.cdr.markForCheck();
      },
      error: () => undefined
    });
  }

  loadUsers(): void {
    this.usersService.getUsers().subscribe({
      next: (data) => {
        this.users = data;
        this.cdr.markForCheck();
      }
    });
  }

  applyFilters(): void {
    const search = (this.searchControl.value || '').toLowerCase().trim();
    const fuente = this.fuenteControl.value || 'Todos';
    const sucursal = this.sucursalControl.value || 'Todos';
    const agente = this.agenteControl.value || 'Todos';
    const fechaFiltro = this.fechaControl.value;
    let fechaFiltroStr = '';
    if (fechaFiltro) {
      const d = new Date(fechaFiltro);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      fechaFiltroStr = `${year}-${month}-${day}`;
    }

    this.filteredLeads = this.leads.filter(lead => {
      // Search matches
      const matchesSearch = !search ||
        (lead.nombreContacto && lead.nombreContacto.toLowerCase().includes(search)) ||
        (lead.empresa && lead.empresa.toLowerCase().includes(search)) ||
        (lead.email && lead.email.toLowerCase().includes(search)) ||
        (lead.telefono && lead.telefono.toLowerCase().includes(search)) ||
        (lead.necesidadInicial && lead.necesidadInicial.toLowerCase().includes(search));

      // Fuente matches
      const matchesFuente = fuente === 'Todos' || lead.fuenteLead === fuente;

      // Sucursal matches
      const matchesSucursal = sucursal === 'Todos' || lead.sucursalQueRecibe === sucursal;

      // Agente matches
      const matchesAgente = agente === 'Todos' || lead.idUsuarioAsignado === parseInt(agente);

      // Fecha matches
      const matchesFecha = !fechaFiltroStr || (lead.fechaRegistro && lead.fechaRegistro.startsWith(fechaFiltroStr));

      return matchesSearch && matchesFuente && matchesSucursal && matchesAgente && matchesFecha;
    });
    this.loadKpis();
    this.cdr.markForCheck();
  }

  getLeadsByStatus(status: string): Lead[] {
    return this.filteredLeads.filter(lead => lead.estatus === status);
  }

  isSLAOverdue(lead: Lead): boolean {
    if (lead.estatus !== 'Nuevo') return false;
    const hrs24 = 24 * 60 * 60 * 1000;
    const elapsed = new Date().getTime() - new Date(lead.fechaRegistro).getTime();
    return elapsed > hrs24;
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(LeadDialogComponent, {
      width: '720px',
      maxWidth: '95vw',
      data: { action: 'create', users: this.users }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.action === 'create') {
        this.leadsService.createLead(result.data).subscribe({
          next: (createdLead) => {
            if (result.archivos && result.archivos.length > 0) {
              this.leadsService.subirArchivosLead(createdLead.id, result.categoria || 'General', result.archivos).subscribe({
                next: () => {
                  this.showSnackBar('Lead y documentos registrados exitosamente', 'OK', 'bg-green-600 text-white');
                  this.loadLeads();
                },
                error: (err) => {
                  console.error('Error al subir archivos:', err);
                  this.showSnackBar('Lead registrado, pero ocurrió un problema al guardar los documentos', 'Cerrar', 'bg-amber-600 text-white');
                  this.loadLeads();
                }
              });
            } else {
              this.showSnackBar('Lead registrado exitosamente en la Bandeja', 'OK', 'bg-green-600 text-white');
              this.loadLeads();
            }
          },
          error: () => this.showSnackBar('Error al registrar lead', 'Cerrar', 'bg-red-600 text-white')
        });
      }
    });
  }

  openEditDialog(lead: Lead): void {
    const dialogRef = this.dialog.open(LeadDialogComponent, {
      width: '720px',
      maxWidth: '95vw',
      data: { action: 'edit', lead: lead, users: this.users }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.action === 'edit') {
        const dto: UpdateLeadDto = result.data;
        this.leadsService.updateLead(lead.id, dto).subscribe({
          next: () => {
            if (result.archivos && result.archivos.length > 0) {
              this.leadsService.subirArchivosLead(lead.id, result.categoria || 'General', result.archivos).subscribe({
                next: () => {
                  this.showSnackBar('Lead y documentos actualizados exitosamente', 'OK', 'bg-green-600 text-white');
                  this.loadLeads();
                },
                error: (err) => {
                  console.error('Error al subir archivos:', err);
                  this.showSnackBar('Lead actualizado, pero ocurrió un problema al guardar los documentos', 'Cerrar', 'bg-amber-600 text-white');
                  this.loadLeads();
                }
              });
            } else {
              this.showSnackBar('Lead actualizado exitosamente', 'OK', 'bg-green-600 text-white');
              this.loadLeads();
            }
          },
          error: () => this.showSnackBar('Error al actualizar el lead', 'Cerrar', 'bg-red-600 text-white')
        });
      }
    });
  }

  /** Visualizacion de solo lectura del lead (icono del ojo en cada tarjeta y fila). */
  openVerDialog(lead: Lead): void {
    const dialogRef = this.dialog.open(LeadVerDialogComponent, {
      width: '760px',
      maxWidth: '95vw',
      data: { lead, users: this.users }
    });
    dialogRef.afterClosed().subscribe((res) => {
      if (res?.accion === 'convertido' || res?.accion === 'descartado' || res?.accion === 'calificado') {
        this.loadLeads();
      }
    });
  }

  convertirARequerimiento(lead: Lead): void {
    Swal.fire({
      title: '¿Convertir en Requerimiento?',
      text: 'Se creará el Requerimiento formal con los datos del lead calificado.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, convertir',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb'
    }).then((res) => {
      if (res.isConfirmed) {
        this.leadsService.convertirARequerimiento(lead.id).subscribe({
          next: (resp) => {
            Swal.fire({
              icon: 'success',
              title: 'Requerimiento generado',
              text: `Folio: ${resp.folio}. Redirigiendo a Requerimientos...`,
              timer: 1800,
              showConfirmButton: false
            });
            this.loadLeads();
            this.router.navigate(['/crm/requerimientos'], { queryParams: { folio: resp.folio } });
          },
          error: (err) => {
            const msg = err?.error?.mensaje || 'Error al convertir el lead a requerimiento';
            this.showSnackBar(msg, 'Cerrar', 'bg-red-600 text-white');
          }
        });
      }
    });
  }

  irARequerimiento(folio?: string): void {
    if (folio) {
      this.router.navigate(['/crm/requerimientos'], { queryParams: { folio } });
    }
  }

  openSeguimientoDialog(lead: Lead): void {
    const dialogRef = this.dialog.open(LeadSeguimientoDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      data: { lead: lead, users: this.users }
    });

    dialogRef.afterClosed().subscribe(() => {
      this.loadLeads();
    });
  }

  openConvertDialog(lead: Lead): void {
    const dialogRef = this.dialog.open(LeadDialogComponent, {
      width: '650px',
      data: { action: 'convert', lead: lead }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.action === 'convert') {
        this.leadsService.convertLead(lead.id, result.data).subscribe({
          next: () => {
            this.showSnackBar('Lead calificado y canalizado exitosamente a Oportunidad', 'OK', 'bg-green-600 text-white');
            this.loadLeads();
          },
          error: (err) => {
            const msg = err.error?.message || 'Error al calificar y canalizar lead';
            this.showSnackBar(msg, 'Cerrar', 'bg-red-600 text-white');
          }
        });
      }
    });
  }

  openDiscardDialog(lead: Lead): void {
    const dialogRef = this.dialog.open(LeadDialogComponent, {
      width: '500px',
      data: { action: 'discard', lead: lead }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.action === 'discard') {
        this.leadsService.discardLead(lead.id, result.data).subscribe({
          next: () => {
            this.showSnackBar('Lead descartado', 'OK', 'bg-slate-600 text-white');
            this.loadLeads();
          },
          error: () => this.showSnackBar('Error al descartar lead', 'Cerrar', 'bg-red-600 text-white')
        });
      }
    });
  }

  deleteLead(id: number): void {
    Swal.fire({
      title: '¿Está seguro?',
      text: '¿Está seguro de que desea eliminar este Lead de forma permanente?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.leadsService.deleteLead(id).subscribe({
          next: () => {
            this.showSnackBar('Lead eliminado exitosamente', 'OK', 'bg-green-600 text-white');
            this.loadLeads();
          },
          error: () => this.showSnackBar('Error al eliminar el lead', 'Cerrar', 'bg-red-600 text-white')
        });
      }
    });
  }

  private showSnackBar(message: string, action: string, panelClass: string): void {
    this.snackBar.open(message, action, {
      duration: 5000,
      panelClass: panelClass.split(' '),
      horizontalPosition: 'end',
      verticalPosition: 'bottom'
    });
  }
}
