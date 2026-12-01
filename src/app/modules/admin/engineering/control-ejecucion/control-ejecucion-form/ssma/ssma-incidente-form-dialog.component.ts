import { ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { abrirVisorArchivo } from 'app/shared/components/visor-archivo/visor-archivo-dialog.component';
import {
    SsmaCasoParecido,
    SsmaCatalogos,
    SsmaIncidenteArchivo,
    SsmaIncidenteDetalle,
    SsmaIncidenteResumen,
    SsmaService
} from './ssma.service';
import { ahoraMx, formatearTamano, mxAUtc, puedeEditarIncidente, resueltoExigeSolucion, utcAMx } from './ssma-utils';

export interface SsmaIncidenteFormData {
    idSeguimiento: number;
    catalogos: SsmaCatalogos;
    /** Si viene, se edita ese incidente; si no, se captura uno nuevo. */
    incidente?: SsmaIncidenteResumen | null;
}

/**
 * Ficha de incidente: qué pasó, causa y solución aplicada, con adjuntos. Mientras se captura, muestra incidentes de
 * cualquier proyecto con una solución ya aplicada parecidos a lo que se escribe (la misma base de conocimiento que usa la IA).
 */
@Component({
    selector: 'app-ssma-incidente-form-dialog',
    standalone: true,
    imports: [
        CommonModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, MatIconModule,
        MatFormFieldModule, MatInputModule, MatSelectModule, MatTooltipModule
    ],
    template: `
        <div class="flex items-center justify-between px-6 py-4 border-b">
            <h2 class="text-lg font-bold flex items-center gap-2">
                <mat-icon class="text-amber-600">health_and_safety</mat-icon>
                {{ esNuevo ? 'Nuevo incidente' : (soloLectura ? 'Incidente' : 'Editar incidente') }}
            </h2>
            <button mat-icon-button type="button" (click)="cerrar()" aria-label="Cerrar"><mat-icon>close</mat-icon></button>
        </div>

        <mat-dialog-content class="!max-h-[72vh]">
            <form [formGroup]="form" class="grid grid-cols-1 md:grid-cols-6 gap-x-4 gap-y-1 pt-3" data-testid="form-incidente">
                <mat-form-field appearance="outline" class="md:col-span-4">
                    <mat-label>Título</mat-label>
                    <input matInput formControlName="titulo" maxlength="200" data-testid="campo-titulo" />
                    <mat-error *ngIf="form.get('titulo')?.errors">Escribe un título de 3 a 200 caracteres.</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-2">
                    <mat-label>Fecha y hora en que ocurrió</mat-label>
                    <input matInput type="datetime-local" formControlName="fecha" [max]="maximo" data-testid="campo-fecha" />
                    <mat-error *ngIf="form.get('fecha')?.errors">Indica cuándo ocurrió (no puede ser futura).</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-2">
                    <mat-label>Tipo</mat-label>
                    <mat-select formControlName="tipo" data-testid="campo-tipo">
                        <mat-option *ngFor="let t of data.catalogos.tipos" [value]="t">{{ t }}</mat-option>
                    </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-2">
                    <mat-label>Gravedad</mat-label>
                    <mat-select formControlName="gravedad" data-testid="campo-gravedad">
                        <mat-option *ngFor="let g of data.catalogos.gravedades" [value]="g">{{ g }}</mat-option>
                    </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-2">
                    <mat-label>Estatus</mat-label>
                    <mat-select formControlName="estatus" data-testid="campo-estatus">
                        <mat-option *ngFor="let e of data.catalogos.estatus" [value]="e">{{ e }}</mat-option>
                    </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-6">
                    <mat-label>¿Qué pasó?</mat-label>
                    <textarea matInput formControlName="descripcion" rows="3" maxlength="4000" data-testid="campo-descripcion"></textarea>
                    <mat-hint>Entre más detalle (equipo, lugar, síntomas), mejor lo encontrará la IA después.</mat-hint>
                    <mat-error *ngIf="form.get('descripcion')?.errors">Describe lo ocurrido (mínimo 10 caracteres).</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline" class="md:col-span-6">
                    <mat-label>Causa (opcional)</mat-label>
                    <textarea matInput formControlName="causa" rows="2" maxlength="2000" data-testid="campo-causa"></textarea>
                </mat-form-field>

                <!-- Casos parecidos de otros proyectos -->
                <div *ngIf="parecidos.length > 0 && !soloLectura" class="md:col-span-6 mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3" data-testid="casos-parecidos">
                    <div class="text-xs font-bold uppercase tracking-wide text-amber-800 mb-2 flex items-center gap-1">
                        <mat-icon class="icon-size-4">lightbulb</mat-icon> Casos parecidos con solución aplicada
                    </div>
                    <div *ngFor="let c of parecidos" class="rounded-lg bg-white border border-amber-100 p-2 mb-2 text-xs" data-testid="caso-parecido">
                        <div class="font-semibold text-slate-800">{{ c.titulo }}
                            <span class="font-normal text-slate-500">· {{ c.proyecto }} · {{ c.fecha | date:'dd/MM/yyyy':'-0600' }} · {{ c.tipo }} / {{ c.gravedad }}</span>
                        </div>
                        <div class="text-slate-600 mt-1"><b>Solución aplicada:</b> {{ c.solucionAplicada }}</div>
                        <button type="button" mat-stroked-button class="!h-7 !text-xs mt-2" (click)="usarSolucion(c)" data-testid="usar-solucion">
                            Usar como base de la solución
                        </button>
                    </div>
                </div>

                <mat-form-field appearance="outline" class="md:col-span-6">
                    <mat-label>Solución aplicada</mat-label>
                    <textarea matInput formControlName="solucionAplicada" rows="3" maxlength="4000" data-testid="campo-solucion"></textarea>
                    <mat-hint>Obligatoria para marcarlo como «Resuelto». Es lo que la IA le sugerirá al equipo la próxima vez.</mat-hint>
                </mat-form-field>
                <div *ngIf="form.errors?.['solucionRequerida'] && form.get('solucionAplicada')?.touched"
                     class="md:col-span-6 text-xs text-red-600 -mt-1 mb-2" data-testid="error-solucion">
                    Para marcar el incidente como resuelto describe la solución aplicada (mínimo 10 caracteres).
                </div>
            </form>

            <!-- Adjuntos -->
            <div class="mt-3 rounded-xl border border-slate-200 p-3" data-testid="adjuntos">
                <div class="flex items-center justify-between mb-2">
                    <div class="text-xs font-bold uppercase tracking-wide text-slate-600">Evidencias y adjuntos</div>
                    <ng-container *ngIf="!soloLectura">
                        <input #archivo type="file" class="hidden" multiple (change)="alElegirArchivos($event)" data-testid="input-adjunto" />
                        <button type="button" mat-stroked-button class="!h-8 !text-xs" (click)="archivo.click()" [disabled]="subiendo">
                            <mat-icon class="icon-size-4 mr-1">attach_file</mat-icon> {{ subiendo ? 'Subiendo…' : 'Adjuntar' }}
                        </button>
                    </ng-container>
                </div>

                <div *ngIf="pendientes.length > 0" class="text-xs text-slate-600 mb-2" data-testid="adjuntos-pendientes">
                    Se subirán al guardar: <span *ngFor="let f of pendientes; let i = index">{{ f.name }}<ng-container *ngIf="i < pendientes.length - 1">, </ng-container></span>
                    <button type="button" class="ml-2 text-red-600 underline" (click)="pendientes = []">Quitar</button>
                </div>

                <div *ngFor="let a of archivos" class="flex items-center gap-2 py-1 text-xs border-b last:border-0" data-testid="adjunto">
                    <mat-icon class="icon-size-4 text-slate-400">description</mat-icon>
                    <span class="flex-1 truncate" [title]="a.nombreOriginal">{{ a.nombreOriginal }}</span>
                    <span class="text-slate-400">{{ tamano(a.tamanoBytes) }}</span>
                    <button type="button" mat-icon-button matTooltip="Ver" (click)="ver(a)" data-testid="adjunto-ver"><mat-icon class="icon-size-4">visibility</mat-icon></button>
                    <button type="button" mat-icon-button matTooltip="Descargar" (click)="descargar(a)"><mat-icon class="icon-size-4">download</mat-icon></button>
                    <button *ngIf="!soloLectura" type="button" mat-icon-button color="warn" matTooltip="Quitar" (click)="quitar(a)" data-testid="adjunto-quitar">
                        <mat-icon class="icon-size-4">delete_outline</mat-icon>
                    </button>
                </div>
                <div *ngIf="archivos.length === 0 && pendientes.length === 0" class="text-xs text-slate-400">Sin adjuntos.</div>
            </div>
        </mat-dialog-content>

        <mat-dialog-actions align="end" class="px-6 pb-4">
            <button mat-button type="button" (click)="cerrar()">{{ soloLectura ? 'Cerrar' : 'Cancelar' }}</button>
            <button *ngIf="!soloLectura" mat-flat-button color="primary" type="button" (click)="guardar()" [disabled]="guardando" data-testid="guardar-incidente">
                {{ guardando ? 'Guardando…' : 'Guardar' }}
            </button>
        </mat-dialog-actions>
    `
})
export class SsmaIncidenteFormDialogComponent implements OnInit, OnDestroy {
    form: FormGroup;
    maximo = ahoraMx();
    parecidos: SsmaCasoParecido[] = [];
    archivos: SsmaIncidenteArchivo[] = [];
    pendientes: File[] = [];
    guardando = false;
    subiendo = false;
    soloLectura = false;
    private detalle: SsmaIncidenteDetalle | null = null;
    private _fin = new Subject<void>();

    get esNuevo(): boolean {
        return !this.data.incidente;
    }

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: SsmaIncidenteFormData,
        private _ref: MatDialogRef<SsmaIncidenteFormDialogComponent, SsmaIncidenteDetalle | null>,
        private _fb: FormBuilder,
        private _ssma: SsmaService,
        private _dialog: MatDialog,
        private _cdr: ChangeDetectorRef
    ) {
        this.form = this._fb.group(
            {
                fecha: [ahoraMx(), Validators.required],
                titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
                tipo: [data.catalogos.tipos[0] ?? '', Validators.required],
                gravedad: [data.catalogos.gravedades[0] ?? '', Validators.required],
                estatus: [data.catalogos.estatus[0] ?? 'Abierto', Validators.required],
                descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(4000)]],
                causa: ['', Validators.maxLength(2000)],
                solucionAplicada: ['', Validators.maxLength(4000)]
            },
            { validators: resueltoExigeSolucion }
        );
    }

    ngOnInit(): void {
        if (this.data.incidente) {
            this.soloLectura = !puedeEditarIncidente(this.data.incidente.creadoPorUsuarioId);
            this._ssma.obtener(this.data.idSeguimiento, this.data.incidente.id).subscribe({
                next: (d) => {
                    this.detalle = d;
                    this.archivos = d.archivos || [];
                    this.form.patchValue({
                        fecha: utcAMx(d.fecha),
                        titulo: d.titulo,
                        tipo: d.tipo,
                        gravedad: d.gravedad,
                        estatus: d.estatus,
                        descripcion: d.descripcion,
                        causa: d.causa ?? '',
                        solucionAplicada: d.solucionAplicada ?? ''
                    }, { emitEvent: false });
                    if (this.soloLectura) this.form.disable({ emitEvent: false });
                    this._cdr.markForCheck();
                },
                error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo abrir', text: err?.error?.mensaje || 'No se pudo cargar el incidente.' })
            });
        }

        // Casos parecidos mientras escribe (la búsqueda nunca estorba: si falla, simplemente no hay sugerencias)
        this.form.valueChanges.pipe(
            map((v) => `${v.titulo ?? ''} ${v.descripcion ?? ''}`.trim()),
            debounceTime(700),
            distinctUntilChanged(),
            switchMap((texto) => (texto.length >= 8 && !this.soloLectura
                ? this._ssma.similares(texto, 3).pipe(catchError(() => of([] as SsmaCasoParecido[])))
                : of([] as SsmaCasoParecido[]))),
            takeUntil(this._fin)
        ).subscribe((lista) => {
            // En una edición no se sugiere el propio incidente
            this.parecidos = (lista || []).filter((c) => c.id !== this.data.incidente?.id);
            this._cdr.markForCheck();
        });
    }

    ngOnDestroy(): void {
        this._fin.next();
        this._fin.complete();
    }

    tamano(bytes: number): string {
        return formatearTamano(bytes);
    }

    usarSolucion(c: SsmaCasoParecido): void {
        const ctrl = this.form.get('solucionAplicada')!;
        const actual = String(ctrl.value ?? '').trim();
        const base = `${c.solucionAplicada}`;
        ctrl.setValue(actual ? `${actual}\n\n— Basado en un caso previo (${c.proyecto}): ${base}` : base);
        ctrl.markAsTouched();
        this._cdr.markForCheck();
    }

    alElegirArchivos(event: Event): void {
        const input = event.target as HTMLInputElement;
        const lista = Array.from(input.files || []);
        input.value = '';
        if (lista.length === 0) return;

        if (this.esNuevo || !this.detalle) {
            // Aún no existe en el API: se suben al guardar
            this.pendientes = [...this.pendientes, ...lista];
            this._cdr.markForCheck();
            return;
        }
        this.subirLista(this.detalle.id, lista);
    }

    private subirLista(idIncidente: number, lista: File[]): void {
        this.subiendo = true;
        this._cdr.markForCheck();
        forkJoin(lista.map((f) => this._ssma.subirArchivo(this.data.idSeguimiento, idIncidente, f).pipe(
            map((a) => ({ ok: true as const, a })),
            catchError((err) => of({ ok: false as const, nombre: f.name, mensaje: err?.error?.mensaje as string | undefined }))
        ))).subscribe((resultados) => {
            this.subiendo = false;
            const subidos = resultados.filter((r): r is { ok: true; a: SsmaIncidenteArchivo } => r.ok).map((r) => r.a);
            this.archivos = [...this.archivos, ...subidos];
            const fallidos = resultados.filter((r) => !r.ok) as { ok: false; nombre: string; mensaje?: string }[];
            if (fallidos.length) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Algunos archivos no se subieron',
                    text: fallidos.map((f) => `${f.nombre}: ${f.mensaje || 'error al subir'}`).join('\n')
                });
            }
            this._cdr.markForCheck();
        });
    }

    ver(a: SsmaIncidenteArchivo): void {
        const id = this.detalle?.id ?? this.data.incidente?.id;
        if (!id) return;
        this._ssma.descargarArchivo(this.data.idSeguimiento, id, a.id).subscribe({
            next: (blob) => abrirVisorArchivo(this._dialog, a.nombreOriginal, blob),
            error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo abrir', text: err?.error?.mensaje || 'No se pudo abrir el archivo.' })
        });
    }

    descargar(a: SsmaIncidenteArchivo): void {
        const id = this.detalle?.id ?? this.data.incidente?.id;
        if (!id) return;
        this._ssma.descargarArchivo(this.data.idSeguimiento, id, a.id).subscribe({
            next: (blob) => {
                const url = URL.createObjectURL(blob);
                const enlace = document.createElement('a');
                enlace.href = url;
                enlace.download = a.nombreOriginal;
                document.body.appendChild(enlace);
                enlace.click();
                document.body.removeChild(enlace);
                URL.revokeObjectURL(url);
            },
            error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo descargar', text: err?.error?.mensaje || 'No se pudo descargar el archivo.' })
        });
    }

    async quitar(a: SsmaIncidenteArchivo): Promise<void> {
        const id = this.detalle?.id ?? this.data.incidente?.id;
        if (!id) return;
        const { value: motivo } = await Swal.fire({
            title: `Quitar «${a.nombreOriginal}»`,
            input: 'textarea',
            inputLabel: 'Motivo (mínimo 10 caracteres)',
            inputValidator: (v) => (!v || v.trim().length < 10 ? 'Escribe un motivo de al menos 10 caracteres.' : null),
            showCancelButton: true,
            confirmButtonText: 'Quitar',
            cancelButtonText: 'Cancelar'
        });
        if (!motivo) return;
        this._ssma.darDeBajaArchivo(this.data.idSeguimiento, id, a.id, motivo.trim()).subscribe({
            next: () => {
                this.archivos = this.archivos.filter((x) => x.id !== a.id);
                this._cdr.markForCheck();
            },
            error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo quitar', text: err?.error?.mensaje || 'No se pudo quitar el archivo.' })
        });
    }

    guardar(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid || this.guardando) return;

        const v = this.form.getRawValue();
        const dto = {
            fecha: mxAUtc(v.fecha),
            titulo: String(v.titulo).trim(),
            tipo: v.tipo,
            gravedad: v.gravedad,
            estatus: v.estatus,
            descripcion: String(v.descripcion).trim(),
            causa: String(v.causa ?? '').trim() || null,
            solucionAplicada: String(v.solucionAplicada ?? '').trim() || null
        };

        this.guardando = true;
        const peticion = this.data.incidente
            ? this._ssma.actualizar(this.data.idSeguimiento, this.data.incidente.id, dto)
            : this._ssma.crear(this.data.idSeguimiento, dto);

        peticion.subscribe({
            next: (guardado) => {
                this.guardando = false;
                if (this.pendientes.length > 0) {
                    // Primero se guarda el incidente; los adjuntos pendientes se suben ya con su id
                    const lista = this.pendientes;
                    this.pendientes = [];
                    this.detalle = guardado;
                    this._ref.close(guardado);
                    forkJoin(lista.map((f) => this._ssma.subirArchivo(this.data.idSeguimiento, guardado.id, f).pipe(catchError(() => of(null))))).subscribe((r) => {
                        if (r.some((x) => x === null)) {
                            Swal.fire({ icon: 'warning', title: 'Incidente guardado', text: 'Algunos adjuntos no se pudieron subir; ábrelo y vuelve a adjuntarlos.' });
                        }
                    });
                    return;
                }
                this._ref.close(guardado);
            },
            error: (err) => {
                this.guardando = false;
                Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: err?.error?.mensaje || 'No se pudo guardar el incidente.' });
                this._cdr.markForCheck();
            }
        });
    }

    cerrar(): void {
        this._ref.close(null);
    }
}
