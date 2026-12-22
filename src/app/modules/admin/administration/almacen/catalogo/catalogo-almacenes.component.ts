import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subscription } from 'rxjs';
import { AlmacenDialogComponent, AlmacenDialogData, AlmacenDialogResult } from '../almacen-dialog/almacen-dialog.component';
import { AlmacenService } from '../almacen.service';
import { Almacen } from '../almacen.types';
import { mensajeErrorAlmacen } from '../almacen.utils';
import { MotivoDialogComponent, MotivoDialogData, MotivoDialogResult } from '../motivo-dialog/motivo-dialog.component';

@Component({
    selector: 'app-almacen-catalogo',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule
    ],
    templateUrl: './catalogo-almacenes.component.html'
})
export class CatalogoAlmacenesComponent implements OnInit {
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _destroyRef = inject(DestroyRef);
    private _subLista?: Subscription;

    almacenes: Almacen[] = [];
    cargando = false;
    /** Falla al cargar el catálogo (reemplaza la tabla). */
    errorCarga: string | null = null;
    /** Falla de una acción (activar o desactivar): se muestra encima y la lista se conserva. */
    errorAccion: string | null = null;
    avisoMensaje: string | null = null;

    busqueda = '';
    mostrarInactivos = true;

    /** Permiso `almacen.catalogo.administrar`: solo muestra u oculta los botones (el API vuelve a validar). */
    puedeAdministrar = false;
    /** Almacenes con un cambio de estado en curso (evita el doble clic). */
    readonly cambiando = new Set<number>();

    get filtrados(): Almacen[] {
        const q = this.busqueda.trim().toLowerCase();
        return this.almacenes.filter((a) => {
            if (!this.mostrarInactivos && !a.activo) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                a.nombre.toLowerCase().includes(q) ||
                (a.sucursal ?? '').toLowerCase().includes(q) ||
                (a.codigoContpaq !== null && String(a.codigoContpaq).includes(q))
            );
        });
    }

    ngOnInit(): void {
        this._service
            .misPermisos()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (permisos) => (this.puedeAdministrar = permisos.catalogo),
                error: () => (this.puedeAdministrar = false)
            });
        this.cargar();
    }

    cargar(): void {
        this._subLista?.unsubscribe();
        this.cargando = true;
        this.errorCarga = null;
        this._subLista = this._service
            .catalogoAlmacenes(false)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (almacenes) => {
                    this.almacenes = almacenes;
                    this.cargando = false;
                },
                error: (err: unknown) => {
                    this.almacenes = [];
                    this.cargando = false;
                    this.errorCarga = mensajeErrorAlmacen(err, 'No se pudo cargar el catálogo de almacenes.');
                }
            });
    }

    nuevo(): void {
        this._abrirFormulario(null);
    }

    editar(almacen: Almacen): void {
        this._abrirFormulario(almacen);
    }

    /** Desactivar pide confirmación; activar no (no pierde nada). */
    cambiarEstado(almacen: Almacen, activar: boolean): void {
        if (this.cambiando.has(almacen.idAlmacen)) {
            return;
        }
        if (activar) {
            this._enviarEstado(almacen, true);
            return;
        }

        const ref = this._dialog.open<MotivoDialogComponent, MotivoDialogData, MotivoDialogResult>(MotivoDialogComponent, {
            data: {
                titulo: 'Desactivar almacén',
                descripcion: `«${almacen.nombre}» ya no se podrá elegir al registrar recepciones. Las recepciones anteriores se conservan.`,
                textoConfirmar: 'Desactivar',
                colorConfirmar: 'warn',
                mostrarCampoTexto: false
            },
            width: '460px',
            maxWidth: '96vw'
        });
        ref.afterClosed().subscribe((resultado) => {
            if (resultado?.confirmado) {
                this._enviarEstado(almacen, false);
            }
        });
    }

    trackPorId(_: number, almacen: Almacen): number {
        return almacen.idAlmacen;
    }

    private _abrirFormulario(almacen: Almacen | null): void {
        const ref = this._dialog.open<AlmacenDialogComponent, AlmacenDialogData, AlmacenDialogResult>(AlmacenDialogComponent, {
            data: { almacen },
            width: '520px',
            maxWidth: '96vw'
        });
        ref.afterClosed().subscribe((resultado) => {
            if (!resultado) {
                return;
            }
            if (resultado.almacen === null) {
                // El almacén desapareció (404): no es un éxito, se avisa como error y se recarga.
                this.avisoMensaje = null;
                this.errorAccion = resultado.mensaje;
            } else {
                this.errorAccion = null;
                this.avisoMensaje = resultado.mensaje;
            }
            this.cargar();
        });
    }

    private _enviarEstado(almacen: Almacen, activo: boolean): void {
        this.cambiando.add(almacen.idAlmacen);
        this.errorAccion = null;
        this.avisoMensaje = null;
        this._service
            .actualizarAlmacen(almacen.idAlmacen, {
                codigoContpaq: almacen.codigoContpaq,
                nombre: almacen.nombre,
                // `null` significa «no cambiar» para el API: se manda tal cual la que ya tiene.
                sucursal: almacen.sucursal,
                activo
            })
            .subscribe({
                next: (guardado) => {
                    this.cambiando.delete(almacen.idAlmacen);
                    this.avisoMensaje = `Se ${activo ? 'activó' : 'desactivó'} el almacén «${guardado.nombre}».`;
                    this.cargar();
                },
                error: (err: unknown) => {
                    this.cambiando.delete(almacen.idAlmacen);
                    this.errorAccion = mensajeErrorAlmacen(err, 'No se pudo cambiar el estado del almacén.');
                    if ((err as { status?: number } | null | undefined)?.status === 404) {
                        this.cargar();
                    }
                }
            });
    }
}
