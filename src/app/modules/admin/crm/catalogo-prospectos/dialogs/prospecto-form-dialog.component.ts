import { ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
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
import { UsersService } from 'app/modules/admin/security/users/users.service';
import {
    CatalogoProspecto,
    CatalogoProspectoDetalle,
    CatalogoProspectoGuardar,
    CatalogoProspectosCatalogos,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { aFechaApi, deFechaApi, mensajeDeError } from '../catalogo-prospectos.utils';

export interface ProspectoFormData {
    /** Si viene, se edita; si no, es un alta. */
    prospecto?: CatalogoProspecto;
    catalogos: CatalogoProspectosCatalogos;
}

/** Alta y edición de la ficha del prospecto (el historial se maneja aparte y no se toca desde aquí). */
@Component({
    selector: 'app-prospecto-form-dialog',
    standalone: true,
    imports: [
        CommonModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule,
        MatInputModule, MatSelectModule, MatIconModule, MatDatepickerModule, MatNativeDateModule
    ],
    template: `
    <div class="flex flex-col w-full max-h-[90vh] bg-white text-default rounded-xl overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
            <div class="flex items-center gap-2">
                <mat-icon class="text-primary">person_add</mat-icon>
                <h2 class="text-lg font-bold">{{ esEdicion ? 'Editar prospecto' : 'Nuevo prospecto' }}</h2>
            </div>
            <button mat-icon-button type="button" (click)="cerrar()" aria-label="Cerrar"><mat-icon>close</mat-icon></button>
        </div>

        <form [formGroup]="form" (ngSubmit)="guardar()" class="flex-auto overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
            <mat-form-field appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Empresa</mat-label>
                <input matInput formControlName="empresa" maxlength="300" data-testid="campo-empresa" />
                <mat-error>Indica la empresa</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Nombre del contacto</mat-label>
                <input matInput formControlName="nombreContacto" maxlength="300" data-testid="campo-contacto" />
                <mat-error>Indica el contacto</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Puesto</mat-label>
                <input matInput formControlName="puesto" maxlength="150" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Teléfono</mat-label>
                <input matInput formControlName="telefono" maxlength="100" />
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Correo electrónico</mat-label>
                <input matInput type="email" formControlName="email" maxlength="255" />
                <mat-error>Correo no válido</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Origen del contacto</mat-label>
                <mat-select formControlName="origen" data-testid="campo-origen">
                    <mat-option *ngFor="let o of catalogos.origenes" [value]="o">{{ o }}</mat-option>
                </mat-select>
                <mat-error>Elige el origen</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Fecha de primer contacto</mat-label>
                <input matInput [matDatepicker]="pPrimer" [max]="hoy" formControlName="fechaPrimerContacto" />
                <mat-datepicker-toggle matSuffix [for]="pPrimer"></mat-datepicker-toggle>
                <mat-datepicker #pPrimer></mat-datepicker>
            </mat-form-field>

            <mat-form-field *ngIf="esExpo" appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Nombre de la expo</mat-label>
                <input matInput formControlName="nombreExpo" maxlength="200" list="expos-prospectos" data-testid="campo-nombre-expo" />
                <datalist id="expos-prospectos">
                    <option *ngFor="let e of expos" [value]="e"></option>
                </datalist>
                <mat-hint>Escríbelo igual que las veces anteriores para contar bien cuántos deja cada expo.</mat-hint>
                <mat-error>Indica en qué expo fue</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Unidad de negocio de interés</mat-label>
                <mat-select formControlName="unidadNegocioInteres" data-testid="campo-unidad">
                    <mat-option *ngFor="let u of catalogos.unidadesNegocio" [value]="u">{{ u }}</mat-option>
                </mat-select>
                <mat-error>Elige la unidad</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Asesor asignado</mat-label>
                <mat-select formControlName="asesorUsuarioId" data-testid="campo-asesor">
                    <mat-option *ngFor="let u of usuarios" [value]="u.usuarioId">{{ u.nombreUsuario }}</mat-option>
                </mat-select>
                <mat-error>Elige al asesor</mat-error>
            </mat-form-field>

            <mat-form-field *ngIf="!esEdicion" appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Próximo seguimiento (opcional)</mat-label>
                <input matInput [matDatepicker]="pProx" [min]="hoy" formControlName="proximoSeguimiento" />
                <mat-datepicker-toggle matSuffix [for]="pProx"></mat-datepicker-toggle>
                <mat-datepicker #pProx></mat-datepicker>
                <mat-hint>Si lo dejas vacío: {{ catalogos.diasEntreSeguimientos }} días después del primer contacto.</mat-hint>
            </mat-form-field>

            <mat-form-field appearance="outline" class="sm:col-span-2" subscriptSizing="dynamic">
                <mat-label>Observaciones</mat-label>
                <textarea matInput rows="3" formControlName="observaciones" maxlength="4000"></textarea>
            </mat-form-field>

            <p *ngIf="error" class="sm:col-span-2 text-sm text-red-600" data-testid="error-form">{{ error }}</p>
        </form>

        <div class="flex justify-end gap-2 px-6 py-4 border-t bg-slate-50">
            <button mat-stroked-button type="button" (click)="cerrar()">Cancelar</button>
            <button mat-flat-button color="primary" type="button" (click)="guardar()" [disabled]="guardando" data-testid="boton-guardar">
                {{ guardando ? 'Guardando…' : 'Guardar' }}
            </button>
        </div>
    </div>`
})
export class ProspectoFormDialogComponent implements OnInit {
    readonly catalogos: CatalogoProspectosCatalogos;
    readonly esEdicion: boolean;
    readonly hoy = new Date();
    usuarios: any[] = [];
    /** Expos ya capturadas, como sugerencia para no escribirlas distinto. */
    expos: string[] = [];
    guardando = false;
    error = '';

    form = this.fb.group({
        empresa: ['', [Validators.required, Validators.maxLength(300)]],
        nombreContacto: ['', [Validators.required, Validators.maxLength(300)]],
        puesto: [''],
        telefono: [''],
        email: ['', [Validators.email]],
        origen: ['', Validators.required],
        nombreExpo: ['', Validators.maxLength(200)],
        fechaPrimerContacto: [new Date() as Date | null],
        unidadNegocioInteres: ['', Validators.required],
        asesorUsuarioId: [null as number | null, Validators.required],
        proximoSeguimiento: [null as Date | null],
        observaciones: ['']
    });

    constructor(
        private fb: FormBuilder,
        private servicio: CatalogoProspectosService,
        private usersService: UsersService,
        private cdr: ChangeDetectorRef,
        private dialogRef: MatDialogRef<ProspectoFormDialogComponent, CatalogoProspectoDetalle | undefined>,
        @Inject(MAT_DIALOG_DATA) private data: ProspectoFormData
    ) {
        this.catalogos = data.catalogos;
        this.esEdicion = !!data.prospecto;
    }

    get esExpo(): boolean {
        return this.form.controls.origen.value === 'Expo';
    }

    ngOnInit(): void {
        // El nombre de la expo solo se pide (y se valida) cuando el origen es «Expo».
        this.form.controls.origen.valueChanges.subscribe((o) => {
            const c = this.form.controls.nombreExpo;
            c.setValidators(o === 'Expo' ? [Validators.required, Validators.maxLength(200)] : Validators.maxLength(200));
            c.updateValueAndValidity();
        });
        const p = this.data.prospecto;
        if (p) {
            this.form.patchValue({
                empresa: p.empresa, nombreContacto: p.nombreContacto, puesto: p.puesto ?? '', telefono: p.telefono ?? '',
                email: p.email ?? '', origen: p.origen, nombreExpo: p.nombreExpo ?? '', fechaPrimerContacto: deFechaApi(p.fechaPrimerContacto),
                unidadNegocioInteres: p.unidadNegocioInteres, asesorUsuarioId: p.asesorUsuarioId, observaciones: p.observaciones ?? ''
            });
        }
        this.usersService.getUsers().subscribe({
            next: (data) => { this.usuarios = data || []; this.cdr.markForCheck(); },
            error: () => { this.error = 'No se pudo cargar la lista de asesores.'; this.cdr.markForCheck(); }
        });
        this.servicio.resumen().subscribe({
            next: (r) => { this.expos = (r.porExpo || []).map((e) => e.nombreExpo); this.cdr.markForCheck(); },
            error: () => {} // solo son sugerencias
        });
    }

    guardar(): void {
        this.error = '';
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        const dto: CatalogoProspectoGuardar = {
            empresa: (v.empresa || '').trim(),
            nombreContacto: (v.nombreContacto || '').trim(),
            puesto: v.puesto?.trim() || null,
            telefono: v.telefono?.trim() || null,
            email: v.email?.trim() || null,
            origen: v.origen!,
            nombreExpo: v.origen === 'Expo' ? v.nombreExpo?.trim() || null : null,
            fechaPrimerContacto: aFechaApi(v.fechaPrimerContacto),
            unidadNegocioInteres: v.unidadNegocioInteres!,
            asesorUsuarioId: v.asesorUsuarioId!,
            observaciones: v.observaciones?.trim() || null
        };
        if (!this.esEdicion) dto.proximoSeguimiento = aFechaApi(v.proximoSeguimiento);

        this.guardando = true;
        const llamada = this.esEdicion
            ? this.servicio.actualizar(this.data.prospecto!.id, dto)
            : this.servicio.crear(dto);
        llamada.subscribe({
            next: (res) => this.dialogRef.close(res),
            error: (err) => {
                this.guardando = false;
                this.error = mensajeDeError(err, 'No se pudo guardar el prospecto.');
                this.cdr.markForCheck();
            }
        });
    }

    cerrar(): void {
        this.dialogRef.close(undefined);
    }
}
