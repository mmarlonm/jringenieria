import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable } from 'rxjs';
import Swal from 'sweetalert2';
import { PedidosService } from '../pedidos.service';
import { RevisorPedido, RevisoresPedidos, SucursalRevisores } from '../pedidos.types';

/**
 * Pedidos › Revisores por sucursal: a quién le llegan los avisos de «Falta tu revisión» de los pedidos de cada sucursal.
 * Solo reciben aviso los configurados aquí que además tengan el permiso de validar el área (pedidos.validar.*).
 */
@Component({
    selector: 'app-revisores-sucursal-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule, MatIconModule, MatTooltipModule],
    template: `
        <h2 mat-dialog-title>Revisores de pedidos por sucursal</h2>
        <mat-dialog-content class="flex flex-col gap-4 min-w-[320px] sm:min-w-[640px]">
            <div class="text-sm text-secondary">
                Los avisos de «Falta tu revisión» (correo y campanita) solo llegan a quienes estén en la sucursal del pedido
                y tengan el permiso de validar el área. Si una sucursal no tiene a nadie, a nadie le llega.
            </div>

            <div *ngIf="cargando" class="text-sm">Cargando…</div>
            <div *ngIf="error" class="text-sm text-red-600" data-testid="error-revisores">{{ error }}</div>

            <ng-container *ngIf="datos">
                <div class="flex flex-col sm:flex-row gap-3 items-start p-3 border rounded-lg bg-gray-50 dark:bg-gray-800">
                    <mat-form-field class="w-full sm:flex-1" subscriptSizing="dynamic">
                        <mat-label>Usuario</mat-label>
                        <mat-select [(ngModel)]="usuarioId" data-testid="select-usuario">
                            <mat-option *ngFor="let c of datos.candidatos" [value]="c.usuarioId">
                                {{ c.nombre }} · {{ c.areas.join(', ') }}{{ c.email ? '' : ' · sin correo' }}
                            </mat-option>
                        </mat-select>
                        <mat-hint *ngIf="!datos.candidatos.length">Nadie tiene permisos pedidos.validar.*: asígnalos en Seguridad › Permisos especiales.</mat-hint>
                    </mat-form-field>
                    <mat-form-field class="w-full sm:w-56" subscriptSizing="dynamic">
                        <mat-label>Sucursal</mat-label>
                        <mat-select [(ngModel)]="unidadId" data-testid="select-sucursal">
                            <mat-option *ngFor="let s of datos.sucursales" [value]="s.unidadId">{{ s.nombre }}</mat-option>
                        </mat-select>
                    </mat-form-field>
                    <button mat-flat-button color="primary" type="button" class="sm:mt-1"
                            [disabled]="!usuarioId || !unidadId || guardando" (click)="agregar()" data-testid="btn-agregar-revisor">
                        Agregar
                    </button>
                </div>

                <div *ngFor="let s of datos.sucursales" class="border rounded-lg p-3" [attr.data-testid]="'sucursal-' + s.unidadId">
                    <div class="font-semibold mb-2">{{ s.nombre }}</div>
                    <div *ngIf="!s.revisores.length" class="text-xs text-amber-700">Sin revisores: los avisos de esta sucursal no le llegan a nadie.</div>
                    <div class="flex flex-wrap gap-2">
                        <div *ngFor="let r of s.revisores" class="flex items-center gap-2 pl-3 pr-1 py-1 rounded-full border bg-white dark:bg-gray-900">
                            <div class="text-sm leading-tight">
                                <div class="font-medium">{{ r.nombre }}</div>
                                <div class="text-xs text-secondary">
                                    {{ r.areas.length ? r.areas.join(', ') : 'sin permiso de validar' }}{{ r.email ? '' : ' · sin correo' }}
                                </div>
                            </div>
                            <button mat-icon-button type="button" class="w-7 h-7 min-h-7" matTooltip="Quitar de {{ s.nombre }}"
                                    [disabled]="guardando" (click)="quitar(s, r)" [attr.data-testid]="'btn-quitar-' + r.id">
                                <mat-icon class="icon-size-4" svgIcon="heroicons_outline:x-mark"></mat-icon>
                            </button>
                        </div>
                    </div>
                </div>
            </ng-container>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button mat-dialog-close type="button">Cerrar</button>
        </mat-dialog-actions>
    `
})
export class RevisoresSucursalDialogComponent implements OnInit {
    datos: RevisoresPedidos | null = null;
    cargando = true;
    guardando = false;
    error: string | null = null;
    usuarioId: number | null = null;
    unidadId: number | null = null;

    constructor(private readonly _pedidosService: PedidosService, private readonly _cdr: ChangeDetectorRef) {}

    ngOnInit(): void {
        this._pedidosService.obtenerRevisores().subscribe({
            next: (d) => {
                this.datos = d;
                this.cargando = false;
                this._cdr.markForCheck();
            },
            error: (err) => {
                this.cargando = false;
                this.error = err?.error?.mensaje || 'No se pudo cargar la configuración.';
                this._cdr.markForCheck();
            }
        });
    }

    agregar(): void {
        if (!this.usuarioId || !this.unidadId || this.guardando) return;
        this.guardar(this._pedidosService.agregarRevisor(this.usuarioId, this.unidadId), () => (this.usuarioId = null));
    }

    async quitar(s: SucursalRevisores, r: RevisorPedido): Promise<void> {
        const confirm = await Swal.fire({
            title: `¿Quitar a ${r.nombre} de ${s.nombre}?`,
            text: 'Dejará de recibir los avisos de revisión de los pedidos de esa sucursal.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, quitar',
            cancelButtonText: 'Cancelar'
        });
        if (!confirm.isConfirmed) return;
        this.guardar(this._pedidosService.quitarRevisor(r.id));
    }

    private guardar(peticion: Observable<RevisoresPedidos>, alTerminar?: () => void): void {
        this.guardando = true;
        peticion.subscribe({
            next: (d) => {
                this.guardando = false;
                this.datos = d;
                alTerminar?.();
                this._cdr.markForCheck();
            },
            error: (err) => {
                this.guardando = false;
                Swal.fire({ icon: 'error', title: 'Revisores por sucursal', text: err?.error?.mensaje || 'No se pudo guardar.' });
                this._cdr.markForCheck();
            }
        });
    }
}
