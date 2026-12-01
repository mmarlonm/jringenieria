import { ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';
import { SsmaCatalogos, SsmaIncidenteResumen, SsmaService } from './ssma.service';
import { SsmaIncidenteFormDialogComponent } from './ssma-incidente-form-dialog.component';
import { puedeEditarIncidente } from './ssma-utils';

export interface SsmaIncidentesDialogData {
    idSeguimiento: number;
    proyecto?: string;
}

/** Registro de incidentes de un proyecto (carpeta «Registro de incidentes» del apartado SSMA). */
@Component({
    selector: 'app-ssma-incidentes-dialog',
    standalone: true,
    imports: [
        CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatFormFieldModule,
        MatInputModule, MatSelectModule, MatTooltipModule, FiltrosColapsablesComponent
    ],
    template: `
        <div class="flex items-center justify-between gap-3 px-6 py-4 border-b">
            <div class="min-w-0">
                <h2 class="text-lg font-bold flex items-center gap-2">
                    <mat-icon class="text-amber-600">health_and_safety</mat-icon> Registro de incidentes
                </h2>
                <div class="text-xs text-slate-500 truncate" *ngIf="data.proyecto">{{ data.proyecto }}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <button mat-flat-button color="primary" type="button" (click)="nuevo()" [disabled]="!catalogos" data-testid="nuevo-incidente">
                    <mat-icon class="mr-1">add</mat-icon> Nuevo incidente
                </button>
                <button mat-icon-button type="button" (click)="cerrar()" aria-label="Cerrar"><mat-icon>close</mat-icon></button>
            </div>
        </div>

        <mat-dialog-content class="!max-h-[72vh] !pt-4">
            <app-filtros-colapsables clave="ssma-incidentes" [(abierto)]="filtrosAbiertos" [activos]="filtrosActivos">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-2">
                    <mat-form-field appearance="outline" class="sm:col-span-2 fuse-mat-dense" subscriptSizing="dynamic">
                        <mat-label>Buscar en título, descripción, causa o solución</mat-label>
                        <input matInput [ngModel]="texto" (ngModelChange)="alEscribir($event)" data-testid="buscar-incidentes" />
                    </mat-form-field>
                    <mat-form-field appearance="outline" class="fuse-mat-dense" subscriptSizing="dynamic">
                        <mat-label>Estatus</mat-label>
                        <mat-select [(ngModel)]="estatus" (selectionChange)="cargar(1)" data-testid="filtro-estatus">
                            <mat-option value="">Todos</mat-option>
                            <mat-option *ngFor="let e of (catalogos?.estatus || [])" [value]="e">{{ e }}</mat-option>
                        </mat-select>
                    </mat-form-field>
                </div>
            </app-filtros-colapsables>

            <div *ngIf="cargando" class="py-10 text-center text-slate-400 text-sm">Cargando…</div>
            <div *ngIf="!cargando && error" class="py-10 text-center text-red-600 text-sm" data-testid="error-incidentes">{{ error }}</div>
            <div *ngIf="!cargando && !error && items.length === 0" class="py-10 text-center text-slate-400 text-sm" data-testid="sin-incidentes">
                {{ (texto || estatus) ? 'Ningún incidente coincide con los filtros.' : 'Aún no hay incidentes registrados en este proyecto.' }}
            </div>

            <div *ngFor="let i of items" class="flex items-start gap-3 p-3 mb-2 rounded-xl border border-slate-200 hover:border-amber-300 transition-colors" data-testid="incidente">
                <div class="pt-0.5">
                    <span class="inline-block w-2.5 h-2.5 rounded-full" [ngClass]="colorGravedad(i.gravedad)" [matTooltip]="'Gravedad: ' + i.gravedad"></span>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="font-semibold text-sm text-slate-800 truncate">{{ i.titulo }}</div>
                    <div class="text-xs text-slate-500 mt-0.5">
                        {{ i.fecha | date:'dd/MM/yyyy HH:mm':'-0600' }} · {{ i.tipo }} · {{ i.gravedad }}
                        <span *ngIf="i.creadoPorNombre"> · {{ i.creadoPorNombre }}</span>
                    </div>
                    <div class="flex items-center gap-2 mt-1">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                              [ngClass]="i.estatus === 'Resuelto' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">{{ i.estatus }}</span>
                        <span *ngIf="i.tieneSolucion" class="text-[10px] text-emerald-700 flex items-center gap-0.5"><mat-icon class="icon-size-3 !w-3 !h-3 !text-[12px]">check</mat-icon> con solución</span>
                        <span *ngIf="i.totalArchivos > 0" class="text-[10px] text-slate-500 flex items-center gap-0.5"><mat-icon class="icon-size-3 !w-3 !h-3 !text-[12px]">attach_file</mat-icon> {{ i.totalArchivos }}</span>
                    </div>
                </div>
                <div class="flex items-center shrink-0">
                    <button mat-icon-button type="button" [matTooltip]="puedeEditar(i) ? 'Ver o editar' : 'Ver'" (click)="abrir(i)" data-testid="abrir-incidente">
                        <mat-icon>{{ puedeEditar(i) ? 'edit' : 'visibility' }}</mat-icon>
                    </button>
                    <button *ngIf="puedeEditar(i)" mat-icon-button color="warn" type="button" matTooltip="Dar de baja" (click)="darDeBaja(i)" data-testid="baja-incidente">
                        <mat-icon>delete_outline</mat-icon>
                    </button>
                </div>
            </div>

            <div *ngIf="total > size" class="flex items-center justify-between pt-2 text-xs text-slate-500">
                <span>{{ (page - 1) * size + 1 }}–{{ min(page * size, total) }} de {{ total }}</span>
                <div class="flex gap-1">
                    <button mat-stroked-button type="button" class="!h-8" [disabled]="page <= 1" (click)="cargar(page - 1)" data-testid="pagina-anterior">Anterior</button>
                    <button mat-stroked-button type="button" class="!h-8" [disabled]="page * size >= total" (click)="cargar(page + 1)" data-testid="pagina-siguiente">Siguiente</button>
                </div>
            </div>
        </mat-dialog-content>
    `
})
export class SsmaIncidentesDialogComponent implements OnInit, OnDestroy {
    catalogos: SsmaCatalogos | null = null;
    items: SsmaIncidenteResumen[] = [];
    total = 0;
    page = 1;
    readonly size = 20;
    texto = '';
    estatus = '';
    cargando = false;
    error: string | null = null;
    filtrosAbiertos = true;
    private _texto$ = new Subject<string>();
    private _fin = new Subject<void>();
    private _cambios = false;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: SsmaIncidentesDialogData,
        private _ref: MatDialogRef<SsmaIncidentesDialogComponent, boolean>,
        private _ssma: SsmaService,
        private _dialog: MatDialog,
        private _cdr: ChangeDetectorRef
    ) {}

    get filtrosActivos(): number {
        return [this.texto, this.estatus].filter((f) => !!f).length;
    }

    ngOnInit(): void {
        this._ssma.catalogos().subscribe({
            next: (c) => {
                this.catalogos = c;
                this._cdr.markForCheck();
            },
            error: () => {
                this.error = 'No se pudieron cargar los catálogos de SSMA.';
                this._cdr.markForCheck();
            }
        });
        this._texto$.pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this._fin)).subscribe(() => this.cargar(1));
        this.cargar(1);
    }

    ngOnDestroy(): void {
        this._fin.next();
        this._fin.complete();
    }

    min(a: number, b: number): number {
        return Math.min(a, b);
    }

    alEscribir(valor: string): void {
        this.texto = valor;
        this._texto$.next(valor.trim());
    }

    cargar(page: number): void {
        this.page = page;
        this.cargando = true;
        this.error = null;
        this._ssma.listar(this.data.idSeguimiento, { estatus: this.estatus, texto: this.texto.trim(), page, size: this.size }).subscribe({
            next: (r) => {
                this.items = r.items || [];
                this.total = r.total || 0;
                this.cargando = false;
                this._cdr.markForCheck();
            },
            error: (err) => {
                this.cargando = false;
                this.error = err?.error?.mensaje || 'No se pudo cargar el registro de incidentes.';
                this._cdr.markForCheck();
            }
        });
    }

    colorGravedad(g: string): string {
        switch (g) {
            case 'Crítica': return 'bg-red-600';
            case 'Alta': return 'bg-orange-500';
            case 'Media': return 'bg-yellow-400';
            default: return 'bg-slate-300';
        }
    }

    puedeEditar(i: SsmaIncidenteResumen): boolean {
        return puedeEditarIncidente(i.creadoPorUsuarioId);
    }

    nuevo(): void {
        this.abrirFormulario(null);
    }

    abrir(i: SsmaIncidenteResumen): void {
        this.abrirFormulario(i);
    }

    private abrirFormulario(incidente: SsmaIncidenteResumen | null): void {
        if (!this.catalogos) return;
        this._dialog
            .open(SsmaIncidenteFormDialogComponent, {
                width: '860px',
                maxWidth: '95vw',
                data: { idSeguimiento: this.data.idSeguimiento, catalogos: this.catalogos, incidente }
            })
            .afterClosed()
            .subscribe((guardado) => {
                if (guardado) {
                    this._cambios = true;
                    this.cargar(this.page);
                }
            });
    }

    async darDeBaja(i: SsmaIncidenteResumen): Promise<void> {
        const { value: motivo } = await Swal.fire({
            title: `Dar de baja «${i.titulo}»`,
            text: 'Dejará de verse en el registro y de sugerirse como caso previo.',
            input: 'textarea',
            inputLabel: 'Motivo (mínimo 10 caracteres)',
            inputValidator: (v) => (!v || v.trim().length < 10 ? 'Escribe un motivo de al menos 10 caracteres.' : null),
            showCancelButton: true,
            confirmButtonText: 'Dar de baja',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc2626'
        });
        if (!motivo) return;

        this._ssma.darDeBaja(this.data.idSeguimiento, i.id, motivo.trim()).subscribe({
            next: () => {
                this._cambios = true;
                this.cargar(this.items.length === 1 && this.page > 1 ? this.page - 1 : this.page);
            },
            error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo dar de baja', text: err?.error?.mensaje || 'No se pudo dar de baja el incidente.' })
        });
    }

    /** Devuelve `true` si hubo cambios, para que la tarjeta de SSMA actualice sus totales. */
    cerrar(): void {
        this._ref.close(this._cambios);
    }
}
