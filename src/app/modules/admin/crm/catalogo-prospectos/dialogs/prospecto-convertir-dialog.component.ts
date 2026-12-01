import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { CatalogoConversion, CatalogoProspecto, CatalogoProspectosService } from '../catalogo-prospectos.service';
import { mensajeDeError } from '../catalogo-prospectos.utils';

export const SUCURSALES_LEAD = ['Pachuca', 'Puebla', 'Querétaro', 'Corporativo'];

/** Convierte el prospecto en un Lead (conserva sus datos y todo el historial de seguimientos). */
@Component({
    selector: 'app-prospecto-convertir-dialog',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule],
    template: `
    <div class="flex flex-col w-full max-h-[90vh] bg-white text-default rounded-xl overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
            <div>
                <div class="flex items-center gap-2">
                    <mat-icon class="text-primary">trending_up</mat-icon>
                    <h2 class="text-lg font-bold">Convertir a oportunidad comercial</h2>
                </div>
                <p class="text-xs text-slate-500 mt-1">{{ data.prospecto.empresa }} · {{ data.prospecto.nombreContacto }}</p>
            </div>
            <button mat-icon-button type="button" (click)="cerrar()" aria-label="Cerrar"><mat-icon>close</mat-icon></button>
        </div>

        <form [formGroup]="form" (ngSubmit)="convertir()" class="flex-auto overflow-y-auto p-6 flex flex-col gap-3">
            <p class="text-sm text-slate-600">
                Se crea un <strong>Lead</strong> con los datos del prospecto y se copian sus
                <strong>{{ data.prospecto.totalSeguimientos }}</strong> seguimientos, para continuar el proceso normal
                (calificar y generar el requerimiento). El prospecto queda como «Convertido» con el vínculo al lead.
            </p>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Necesidad inicial (requerimiento definido)</mat-label>
                <textarea matInput rows="3" formControlName="necesidadInicial" data-testid="campo-necesidad"></textarea>
                <mat-error>Describe el requerimiento</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Sucursal que recibe</mat-label>
                <mat-select formControlName="sucursalQueRecibe" data-testid="campo-sucursal">
                    <mat-option *ngFor="let s of sucursales" [value]="s">{{ s }}</mat-option>
                </mat-select>
                <mat-error>Elige la sucursal</mat-error>
            </mat-form-field>

            <p *ngIf="error" class="text-sm text-red-600" data-testid="error-form">{{ error }}</p>
        </form>

        <div class="flex justify-end gap-2 px-6 py-4 border-t bg-slate-50">
            <button mat-stroked-button type="button" (click)="cerrar()">Cancelar</button>
            <button mat-flat-button color="primary" type="button" (click)="convertir()" [disabled]="guardando" data-testid="boton-convertir">
                {{ guardando ? 'Convirtiendo…' : 'Convertir a Lead' }}
            </button>
        </div>
    </div>`
})
export class ProspectoConvertirDialogComponent {
    readonly sucursales = SUCURSALES_LEAD;
    guardando = false;
    error = '';

    form = this.fb.group({
        necesidadInicial: ['', Validators.required],
        sucursalQueRecibe: ['', Validators.required]
    });

    constructor(
        private fb: FormBuilder,
        private servicio: CatalogoProspectosService,
        private cdr: ChangeDetectorRef,
        private dialogRef: MatDialogRef<ProspectoConvertirDialogComponent, CatalogoConversion | undefined>,
        @Inject(MAT_DIALOG_DATA) public data: { prospecto: CatalogoProspecto }
    ) {}

    convertir(): void {
        this.error = '';
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        this.guardando = true;
        this.servicio.convertirALead(this.data.prospecto.id, {
            necesidadInicial: (v.necesidadInicial || '').trim(),
            sucursalQueRecibe: v.sucursalQueRecibe!
        }).subscribe({
            next: (res) => this.dialogRef.close(res),
            error: (err) => {
                this.guardando = false;
                this.error = mensajeDeError(err, 'No se pudo convertir el prospecto.');
                this.cdr.markForCheck();
            }
        });
    }

    cerrar(): void {
        this.dialogRef.close(undefined);
    }
}
