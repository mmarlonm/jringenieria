import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import {
    CatalogoProspecto,
    CatalogoProspectoDetalle,
    CatalogoProspectosCatalogos,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { aFechaApi, mensajeDeError } from '../catalogo-prospectos.utils';

export interface ProspectoSeguimientoData {
    prospecto: CatalogoProspecto;
    catalogos: CatalogoProspectosCatalogos;
}

/** Registra un contacto. Es solo de agregar: lo capturado queda en el historial y ya no se puede cambiar. */
@Component({
    selector: 'app-prospecto-seguimiento-dialog',
    standalone: true,
    imports: [
        CommonModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule,
        MatInputModule, MatSelectModule, MatIconModule, MatDatepickerModule, MatNativeDateModule
    ],
    template: `
    <div class="flex flex-col w-full max-h-[90vh] bg-white text-default rounded-xl overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
            <div>
                <div class="flex items-center gap-2">
                    <mat-icon class="text-primary">add_ic_call</mat-icon>
                    <h2 class="text-lg font-bold">Registrar seguimiento</h2>
                </div>
                <p class="text-xs text-slate-500 mt-1">{{ data.prospecto.empresa }} · {{ data.prospecto.nombreContacto }}</p>
            </div>
            <button mat-icon-button type="button" (click)="cerrar()" aria-label="Cerrar"><mat-icon>close</mat-icon></button>
        </div>

        <form [formGroup]="form" (ngSubmit)="guardar()" class="flex-auto overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Fecha del seguimiento</mat-label>
                <input matInput [matDatepicker]="pFecha" [max]="hoy" formControlName="fechaSeguimiento" (dateChange)="sugerirProximo()" />
                <mat-datepicker-toggle matSuffix [for]="pFecha"></mat-datepicker-toggle>
                <mat-datepicker #pFecha></mat-datepicker>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Medio de contacto</mat-label>
                <mat-select formControlName="medio" data-testid="campo-medio">
                    <mat-option *ngFor="let m of data.catalogos.medios" [value]="m">{{ m }}</mat-option>
                </mat-select>
                <mat-error>Elige el medio</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Observaciones y resultado</mat-label>
                <textarea matInput rows="3" formControlName="resultado" maxlength="4000" data-testid="campo-resultado"></textarea>
                <mat-error>Cuenta qué pasó en el contacto</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Acuerdos o compromisos</mat-label>
                <textarea matInput rows="2" formControlName="acuerdos" maxlength="4000"></textarea>
            </mat-form-field>

            <mat-form-field appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Fecha del próximo seguimiento</mat-label>
                <input matInput [matDatepicker]="pProx" [min]="minimoProximo" formControlName="proximoSeguimiento" data-testid="campo-proximo" />
                <mat-datepicker-toggle matSuffix [for]="pProx"></mat-datepicker-toggle>
                <mat-datepicker #pProx></mat-datepicker>
                <mat-hint>Se propone a {{ data.catalogos.diasEntreSeguimientos }} días; puedes cambiarla.</mat-hint>
            </mat-form-field>

            <p class="sm:col-span-2 text-xs text-slate-500 flex items-start gap-1">
                <mat-icon class="icon-size-4 shrink-0">info</mat-icon>
                Al guardar se apaga la alarma y el seguimiento queda en el historial; no se podrá editar ni borrar.
            </p>
            <p *ngIf="error" class="sm:col-span-2 text-sm text-red-600" data-testid="error-form">{{ error }}</p>
        </form>

        <div class="flex justify-end gap-2 px-6 py-4 border-t bg-slate-50">
            <button mat-stroked-button type="button" (click)="cerrar()">Cancelar</button>
            <button mat-flat-button color="primary" type="button" (click)="guardar()" [disabled]="guardando" data-testid="boton-guardar">
                {{ guardando ? 'Guardando…' : 'Registrar' }}
            </button>
        </div>
    </div>`
})
export class ProspectoSeguimientoDialogComponent {
    readonly hoy = new Date();
    guardando = false;
    error = '';

    form = this.fb.group({
        fechaSeguimiento: [new Date() as Date | null, Validators.required],
        medio: ['', Validators.required],
        resultado: ['', [Validators.required, Validators.maxLength(4000)]],
        acuerdos: [''],
        proximoSeguimiento: [null as Date | null, Validators.required]
    });

    constructor(
        private fb: FormBuilder,
        private servicio: CatalogoProspectosService,
        private cdr: ChangeDetectorRef,
        private dialogRef: MatDialogRef<ProspectoSeguimientoDialogComponent, CatalogoProspectoDetalle | undefined>,
        @Inject(MAT_DIALOG_DATA) public data: ProspectoSeguimientoData
    ) {
        this.sugerirProximo();
    }

    /** El próximo seguimiento no puede ser el mismo día ni anterior al contacto. */
    get minimoProximo(): Date {
        const f = this.form.value.fechaSeguimiento ? new Date(this.form.value.fechaSeguimiento) : new Date();
        f.setDate(f.getDate() + 1);
        return f;
    }

    /** Propone «fecha del seguimiento + 30 días»; el asesor puede cambiarla. */
    sugerirProximo(): void {
        const base = this.form.value.fechaSeguimiento ? new Date(this.form.value.fechaSeguimiento) : new Date();
        base.setDate(base.getDate() + this.data.catalogos.diasEntreSeguimientos);
        this.form.patchValue({ proximoSeguimiento: base }, { emitEvent: false });
    }

    guardar(): void {
        this.error = '';
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        this.guardando = true;
        this.servicio.agregarSeguimiento(this.data.prospecto.id, {
            fechaSeguimiento: aFechaApi(v.fechaSeguimiento),
            medio: v.medio!,
            resultado: (v.resultado || '').trim(),
            acuerdos: v.acuerdos?.trim() || null,
            proximoSeguimiento: aFechaApi(v.proximoSeguimiento)
        }).subscribe({
            next: (res) => this.dialogRef.close(res),
            error: (err) => {
                this.guardando = false;
                this.error = mensajeDeError(err, 'No se pudo registrar el seguimiento.');
                this.cdr.markForCheck();
            }
        });
    }

    cerrar(): void {
        this.dialogRef.close(undefined);
    }
}
