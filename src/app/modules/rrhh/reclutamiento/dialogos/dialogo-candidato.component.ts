import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FORMATOS_CV, formatearTamano, validarArchivoCv } from '../cv-archivo.utils';
import { TEXTO_CONSENTIMIENTO_IA } from '../reclutamiento.constants';
import { ReclutamientoService } from '../reclutamiento.service';
import { Candidato } from '../reclutamiento.types';

@Component({
    selector: 'app-dialogo-candidato',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatCheckboxModule,
        MatIconModule
    ],
    template: `
        <div class="flex flex-col max-w-xl w-full">
            <div class="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-700">
                <h2 class="text-xl font-semibold text-gray-800 dark:text-gray-100">
                    {{ data?.candidato ? 'Editar Candidato' : 'Registrar Nuevo Candidato' }}
                </h2>
                <button mat-icon-button mat-dialog-close>
                    <mat-icon svgIcon="heroicons_outline:x-mark"></mat-icon>
                </button>
            </div>

            <form [formGroup]="form" (ngSubmit)="guardar()" class="flex flex-col gap-4 pt-4">
                <!-- Este diálogo tiene más encabezado y pie que el estándar: se reserva más alto (19 rem en vez de 16) para que los botones no queden al ras del borde. -->
                <mat-dialog-content class="dialogo-alto !p-0 !pt-2 !pr-1 space-y-4"
                                    style="max-height: calc(100vh - 19rem) !important; max-height: calc(100dvh - 19rem) !important">
                    <mat-form-field appearance="outline" class="w-full">
                        <mat-label>Nombre Completo</mat-label>
                        <input matInput formControlName="nombre" placeholder="Ej. Juan Pérez García" />
                        <mat-error *ngIf="form.get('nombre')?.hasError('required')">El nombre es obligatorio</mat-error>
                    </mat-form-field>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <mat-form-field appearance="outline" class="w-full">
                            <mat-label>Correo Electrónico</mat-label>
                            <input matInput type="email" formControlName="email" placeholder="juan@ejemplo.com" />
                        </mat-form-field>

                        <mat-form-field appearance="outline" class="w-full">
                            <mat-label>Teléfono</mat-label>
                            <input matInput formControlName="telefono" placeholder="Ej. 771 123 4567" />
                        </mat-form-field>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <mat-form-field appearance="outline" class="w-full">
                            <mat-label>Fuente de Reclutamiento</mat-label>
                            <mat-select formControlName="fuente">
                                <mat-option value="LinkedIn">LinkedIn</mat-option>
                                <mat-option value="Computrabajo">Computrabajo</mat-option>
                                <mat-option value="OCC">OCC</mat-option>
                                <mat-option value="Referido">Referido</mat-option>
                                <mat-option value="Bolsa de trabajo interna">Bolsa de trabajo interna</mat-option>
                                <mat-option value="Feria de empleo">Feria de empleo</mat-option>
                                <mat-option value="Otro">Otro</mat-option>
                            </mat-select>
                            <mat-error *ngIf="form.get('fuente')?.hasError('required')">La fuente es obligatoria</mat-error>
                        </mat-form-field>

                        <mat-form-field appearance="outline" class="w-full">
                            <mat-label>Expectativa Salarial Mensual</mat-label>
                            <input matInput type="number" formControlName="expectativaSalarial" placeholder="0.00" />
                        </mat-form-field>
                    </div>

                    <mat-form-field appearance="outline" class="w-full">
                        <mat-label>Notas Iniciales</mat-label>
                        <textarea matInput formControlName="notas" rows="2" placeholder="Observaciones iniciales del candidato..."></textarea>
                    </mat-form-field>

                    <!-- Currículum Vitae: archivo (se lee su texto) -->
                    <div class="flex flex-col gap-2 p-3.5 rounded-lg border border-gray-200 dark:border-gray-700">
                        <div class="flex items-center justify-between gap-3">
                            <div class="min-w-0">
                                <span class="text-sm font-semibold text-gray-800 dark:text-gray-100">Archivo del currículum</span>
                                <p class="text-xs text-gray-500 dark:text-gray-400">PDF o Word (.docx). Su texto llena la caja de abajo para que lo revises.</p>
                            </div>
                            <input #selector type="file" class="hidden" [accept]="formatosCv" (change)="seleccionarArchivo($event)" />
                            <button mat-stroked-button type="button" class="shrink-0" (click)="selector.click()" [disabled]="leyendoCv || guardando">
                                <mat-icon svgIcon="heroicons_outline:paper-clip"></mat-icon>
                                <span class="ml-1">{{ archivo || cvActualNombre ? 'Cambiar archivo' : 'Elegir archivo' }}</span>
                            </button>
                        </div>

                        <p *ngIf="leyendoCv" class="text-xs text-gray-500">Leyendo el archivo...</p>

                        <div *ngIf="archivo" class="flex items-center justify-between gap-2 text-xs text-gray-700 dark:text-gray-200">
                            <span class="truncate">{{ archivo.name }} · {{ tamanoLegible(archivo.size) }}<span *ngIf="cvActualNombre"> · reemplazará al archivo actual al guardar</span></span>
                            <button mat-button type="button" (click)="quitarArchivoNuevo()">Quitar</button>
                        </div>

                        <div *ngIf="!archivo && cvActualNombre" class="flex items-center justify-between gap-2 text-xs text-gray-700 dark:text-gray-200">
                            <span class="truncate" [class.line-through]="quitarCvActual">Archivo actual: {{ cvActualNombre }}<span *ngIf="data.candidato?.cvArchivoTamano"> · {{ tamanoLegible(data.candidato!.cvArchivoTamano!) }}</span></span>
                            <span *ngIf="quitarCvActual" class="text-amber-700 dark:text-amber-300 shrink-0">Se quitará al guardar</span>
                            <button mat-button type="button" class="shrink-0" (click)="marcarQuitarCv(!quitarCvActual)">{{ quitarCvActual ? 'Deshacer' : 'Quitar' }}</button>
                        </div>

                        <p *ngIf="errorCv" class="text-xs text-red-600 dark:text-red-400">{{ errorCv }}</p>
                        <p *ngIf="avisoCv" class="text-xs text-amber-700 dark:text-amber-300">{{ avisoCv }}</p>

                        <div *ngIf="textoPropuesto !== null" class="flex items-center justify-between gap-2 text-xs text-gray-700 dark:text-gray-200">
                            <span>La caja ya tenía texto y no se modificó.</span>
                            <button mat-button type="button" class="shrink-0" (click)="usarTextoDelArchivo()">Usar el texto del archivo (reemplaza el actual)</button>
                        </div>
                    </div>

                    <!-- Currículum Vitae en texto -->
                    <mat-form-field appearance="outline" class="w-full">
                        <mat-label>Currículum Vitae (Texto)</mat-label>
                        <textarea matInput formControlName="cvTexto" rows="4" maxlength="12000"
                                  placeholder="Pega aquí el texto del CV del candidato para análisis de preselección con IA..."></textarea>
                        <mat-hint align="end">{{ (form.get('cvTexto')?.value?.length || 0) }} / 12,000</mat-hint>
                    </mat-form-field>

                    <!-- Consentimiento IA -->
                    <div class="p-4 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700/50">
                        <mat-checkbox formControlName="consentimientoIa" color="primary">
                            <span class="font-medium text-indigo-950 dark:text-indigo-200 text-xs">
                                {{ textoConsentimientoIa }}
                            </span>
                        </mat-checkbox>
                    </div>

                    <!-- Aviso de privacidad -->
                    <div class="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50">
                        <mat-checkbox formControlName="avisoPrivacidadAceptado" color="primary">
                            <span class="font-medium text-amber-900 dark:text-amber-200">
                                Aviso de privacidad firmado / aceptado
                            </span>
                        </mat-checkbox>
                        <p class="text-xs text-amber-700 dark:text-amber-300 mt-1 pl-7">
                            Obligatorio para que el candidato pueda ser entrevistado, evaluado o calificado.
                        </p>
                    </div>
                </mat-dialog-content>

                <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <button mat-button type="button" mat-dialog-close>Cancelar</button>
                    <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid || guardando || leyendoCv">
                        {{ guardando ? 'Guardando...' : (data?.candidato ? 'Actualizar' : 'Registrar Candidato') }}
                    </button>
                </div>
            </form>
        </div>
    `
})
export class DialogoCandidatoComponent implements OnInit {
    private readonly _fb = inject(FormBuilder);
    private readonly _dialogRef = inject(MatDialogRef<DialogoCandidatoComponent>);
    private readonly _service = inject(ReclutamientoService);

    form!: FormGroup;
    guardando = false;
    readonly textoConsentimientoIa = TEXTO_CONSENTIMIENTO_IA;
    readonly formatosCv = FORMATOS_CV;
    readonly tamanoLegible = formatearTamano;

    /** Archivo elegido en esta ventana: se sube después de guardar al candidato. */
    archivo: File | null = null;
    leyendoCv = false;
    errorCv: string | null = null;
    avisoCv: string | null = null;
    /** Texto del archivo cuando la caja ya tenía texto: no se pisa sin que RRHH lo pida. */
    textoPropuesto: string | null = null;
    /** Se eliminará el archivo que el candidato ya tenía al guardar. */
    quitarCvActual = false;

    get cvActualNombre(): string | null {
        return this.data?.candidato?.cvArchivoNombre ?? null;
    }

    constructor(@Inject(MAT_DIALOG_DATA) public data: { requisicionId: number; candidato?: Candidato }) {}

    ngOnInit(): void {
        this.form = this._fb.group({
            nombre: [this.data?.candidato?.nombre || '', [Validators.required, Validators.maxLength(200)]],
            email: [this.data?.candidato?.email || '', [Validators.email, Validators.maxLength(150)]],
            telefono: [this.data?.candidato?.telefono || '', [Validators.maxLength(50)]],
            fuente: [this.data?.candidato?.fuente || 'LinkedIn', [Validators.required]],
            expectativaSalarial: [this.data?.candidato?.expectativaSalarial || null],
            notas: [this.data?.candidato?.notas || ''],
            cvTexto: [this.data?.candidato?.cvTexto || '', [Validators.maxLength(12000)]],
            consentimientoIa: [this.data?.candidato?.consentimientoIa || false],
            avisoPrivacidadAceptado: [this.data?.candidato?.avisoPrivacidadAceptado || false]
        });
    }

    seleccionarArchivo(evento: Event): void {
        const selector = evento.target as HTMLInputElement;
        const elegido = selector.files?.[0] ?? null;
        selector.value = ''; // permite volver a elegir el mismo archivo
        if (!elegido) return;

        this.errorCv = null;
        this.avisoCv = null;
        this.textoPropuesto = null;
        const problema = validarArchivoCv(elegido.name, elegido.size);
        if (problema) {
            this.errorCv = problema;
            return;
        }

        this.leyendoCv = true;
        this._service.extraerTextoCv(elegido).subscribe({
            next: (leido) => {
                this.leyendoCv = false;
                this.archivo = elegido;
                this.quitarCvActual = false;
                if (leido.sinTexto) {
                    this.avisoCv = 'No se encontró texto en el archivo (¿es un PDF escaneado?). Se guardará igual, pero pega el texto del CV para poder usar la IA.';
                    return;
                }
                if (leido.truncado) this.avisoCv = 'El CV es muy largo: se recortó el texto para que quepa en la caja (12,000 caracteres).';
                if (this.form.get('cvTexto')!.value?.trim()) {
                    this.textoPropuesto = leido.texto;
                } else {
                    this.form.patchValue({ cvTexto: leido.texto });
                    this.form.get('cvTexto')!.markAsDirty();
                }
            },
            error: (err) => {
                this.leyendoCv = false;
                this.errorCv = err?.error?.mensaje || 'No se pudo leer el archivo.';
            }
        });
    }

    usarTextoDelArchivo(): void {
        if (this.textoPropuesto === null) return;
        this.form.patchValue({ cvTexto: this.textoPropuesto });
        this.form.get('cvTexto')!.markAsDirty();
        this.textoPropuesto = null;
    }

    quitarArchivoNuevo(): void {
        this.archivo = null;
        this.avisoCv = null;
        this.errorCv = null;
        this.textoPropuesto = null;
    }

    marcarQuitarCv(quitar: boolean): void {
        this.quitarCvActual = quitar;
    }

    /** El candidato ya está guardado: el archivo se sube (o se quita) aparte, y un fallo ahí no deshace lo anterior. */
    private terminar(candidato: Candidato): void {
        const cierre = () => {
            this.guardando = false;
            this._dialogRef.close(candidato);
        };
        const falla = (err: any) => {
            alert(
                `El candidato se guardó, pero el archivo del CV no se pudo ${this.archivo ? 'subir' : 'quitar'}: ` +
                    `${err?.error?.mensaje || 'error desconocido'}. Puedes volver a intentarlo editando al candidato.`
            );
            cierre();
        };

        if (this.archivo) {
            this._service.subirCv(candidato.candidatoId, this.archivo).subscribe({ next: cierre, error: falla });
        } else if (this.quitarCvActual && this.cvActualNombre) {
            this._service.eliminarCv(candidato.candidatoId).subscribe({ next: cierre, error: falla });
        } else {
            cierre();
        }
    }

    guardar(): void {
        if (this.form.invalid) return;
        this.guardando = true;
        const val = this.form.value;

        if (this.data?.candidato) {
            this._service.actualizarCandidato(this.data.candidato.candidatoId, val).subscribe({
                next: (res) => this.terminar(res),
                error: (err) => {
                    this.guardando = false;
                    alert(err?.error?.mensaje || 'Error al actualizar el candidato');
                }
            });
        } else {
            this._service.crearCandidato({
                ...val,
                requisicionId: this.data.requisicionId
            }).subscribe({
                next: (res) => this.terminar(res),
                error: (err) => {
                    this.guardando = false;
                    alert(err?.error?.mensaje || 'Error al registrar el candidato');
                }
            });
        }
    }
}

