import { ChangeDetectorRef, Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SsmaService } from './ssma.service';
import { SsmaIncidentesDialogComponent } from './ssma-incidentes-dialog.component';

/**
 * Contenido de la subcarpeta «Registro de incidentes» del apartado SSMA: resumen del registro y acceso a él.
 * Los incidentes son fichas (no archivos sueltos): por eso esta subcarpeta muestra esto en lugar de la lista de archivos.
 */
@Component({
    selector: 'app-ssma-registro-resumen',
    standalone: true,
    imports: [CommonModule, MatButtonModule, MatIconModule],
    template: `
        <div class="flex flex-col items-center text-center py-6 px-2 rounded-xl border border-amber-200 bg-amber-50/60" data-testid="ssma-resumen">
            <mat-icon class="text-amber-600 mb-2">health_and_safety</mat-icon>
            <div class="text-xs font-bold text-slate-700" data-testid="ssma-resumen-texto">
                <ng-container *ngIf="!error; else sinDatos">
                    <ng-container *ngIf="total !== null; else cargando">
                        {{ total }} {{ total === 1 ? 'incidente' : 'incidentes' }}<span *ngIf="abiertos"> · {{ abiertos }} {{ abiertos === 1 ? 'abierto' : 'abiertos' }}</span>
                    </ng-container>
                </ng-container>
                <ng-template #cargando>Cargando…</ng-template>
                <ng-template #sinDatos>No se pudo leer el registro</ng-template>
            </div>
            <div class="text-[10px] text-slate-500 mt-1 mb-3">Cada incidente guarda qué pasó, la causa y la solución aplicada; la IA los consulta para sugerir soluciones.</div>
            <button mat-flat-button color="primary" type="button" class="!rounded-xl" (click)="abrir()" data-testid="ssma-abrir-registro">
                Abrir registro de incidentes
            </button>
        </div>
    `
})
export class SsmaRegistroResumenComponent implements OnChanges {
    @Input() idSeguimiento = 0;
    @Input() proyecto = '';

    total: number | null = null;
    abiertos = 0;
    error = false;

    constructor(private _ssma: SsmaService, private _dialog: MatDialog, private _cdr: ChangeDetectorRef) {}

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['idSeguimiento'] && this.idSeguimiento) this.cargar();
    }

    cargar(): void {
        forkJoin({
            todos: this._ssma.listar(this.idSeguimiento, { size: 1 }),
            abiertos: this._ssma.listar(this.idSeguimiento, { size: 1, estatus: 'Abierto' })
        }).pipe(catchError(() => of(null))).subscribe((r) => {
            this.error = r === null;
            this.total = r?.todos.total ?? null;
            this.abiertos = r?.abiertos.total ?? 0;
            this._cdr.markForCheck();
        });
    }

    abrir(): void {
        this._dialog
            .open(SsmaIncidentesDialogComponent, {
                width: '960px',
                maxWidth: '95vw',
                data: { idSeguimiento: this.idSeguimiento, proyecto: this.proyecto }
            })
            .afterClosed()
            .subscribe((hubo) => {
                if (hubo) this.cargar();
            });
    }
}
