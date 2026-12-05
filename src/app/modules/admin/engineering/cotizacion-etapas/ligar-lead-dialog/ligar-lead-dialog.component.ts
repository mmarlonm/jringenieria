import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { Lead, LeadsService } from 'app/modules/admin/crm/leads/leads.service';

export interface LigarLeadDialogData {
    idSeguimiento: number;
    empresa?: string | null;
    solicitanteNombre?: string | null;
}

/** Resultado: `leadId` null = crear un lead nuevo con los datos del caso. */
export interface LigarLeadDialogResultado {
    leadId: number | null;
}

/** Elige si al caso (creado antes del proceso comercial) se le crea un lead o se liga a uno existente. */
@Component({
    selector: 'app-ligar-lead-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatIconModule],
    template: `
        <h2 mat-dialog-title>Lead del caso #{{ data.idSeguimiento }}</h2>
        <mat-dialog-content class="flex flex-col gap-4">
            <p class="text-sm text-slate-600 dark:text-slate-300">
                Este caso se creó antes del proceso comercial. Crea su lead con los datos del caso
                ({{ data.solicitanteNombre || 'sin contacto' }} · {{ data.empresa || 'sin empresa' }}) o lígalo a un lead que ya exista.
            </p>
            <button mat-flat-button color="primary" type="button" data-testid="crear-lead-nuevo" (click)="elegir(null)">
                <mat-icon class="mr-1">person_add</mat-icon> Crear lead nuevo con los datos del caso
            </button>

            <div class="border-t border-slate-200 dark:border-slate-700 pt-3">
                <mat-form-field class="w-full" subscriptSizing="dynamic">
                    <mat-label>Buscar lead existente (empresa, contacto o #)</mat-label>
                    <input matInput [(ngModel)]="texto" data-testid="buscar-lead" autocomplete="off">
                </mat-form-field>
                <div *ngIf="cargando" class="py-3 text-xs text-slate-400">Cargando leads…</div>
                <div *ngIf="error" class="py-3 text-xs text-red-600">{{ error }}</div>
                <div *ngIf="!cargando && !error && coincidencias.length === 0" class="py-3 text-xs text-slate-400">
                    Ningún lead coincide.
                </div>
                <div class="flex flex-col divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    <div *ngFor="let l of coincidencias" class="flex items-center justify-between gap-2 py-2">
                        <div class="min-w-0">
                            <div class="text-sm font-medium truncate">#{{ l.id }} · {{ l.empresa }}</div>
                            <div class="text-xs text-slate-500 truncate">
                                {{ l.nombreContacto }} · {{ l.estatus }}<span *ngIf="l.requerimientoFolio"> · {{ l.requerimientoFolio }}</span>
                            </div>
                        </div>
                        <button mat-stroked-button type="button" [attr.data-testid]="'ligar-lead-' + l.id" (click)="elegir(l.id)">Ligar</button>
                    </div>
                </div>
            </div>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button type="button" mat-dialog-close>Cancelar</button>
        </mat-dialog-actions>
    `
})
export class LigarLeadDialogComponent implements OnInit {
    leads: Lead[] = [];
    texto = '';
    cargando = true;
    error: string | null = null;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: LigarLeadDialogData,
        private dialogRef: MatDialogRef<LigarLeadDialogComponent, LigarLeadDialogResultado>,
        private leadsService: LeadsService
    ) {
        this.texto = data.empresa?.trim() || '';
    }

    ngOnInit(): void {
        this.leadsService.getLeads().subscribe({
            next: (leads) => {
                this.leads = (leads || []).filter(l => l.estatus !== 'Descartado');
                this.cargando = false;
            },
            error: () => {
                this.cargando = false;
                this.error = 'No se pudieron cargar los leads.';
            }
        });
    }

    /** Los primeros 20 que coinciden con el texto. */
    get coincidencias(): Lead[] {
        const t = this.texto.trim().toLowerCase();
        const lista = !t ? this.leads : this.leads.filter(l =>
            [l.empresa, l.nombreContacto, '#' + l.id, String(l.id)].some(v => (v || '').toLowerCase().includes(t)));
        return lista.slice(0, 20);
    }

    elegir(leadId: number | null): void {
        this.dialogRef.close({ leadId });
    }
}
