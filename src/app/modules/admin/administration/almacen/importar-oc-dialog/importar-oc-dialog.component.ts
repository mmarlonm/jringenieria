import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AlmacenService } from '../almacen.service';
import { ImportacionOcResultado } from '../almacen.types';
import { mensajeErrorAlmacen } from '../almacen.utils';

/** Ventana de días que acepta el API para traer las OC de CONTPAQi. */
export const DIAS_IMPORTACION_MIN = 1;
export const DIAS_IMPORTACION_MAX = 365;
export const DIAS_IMPORTACION_OMISION = 90;

/**
 * Trae a Almacén las OC pendientes de CONTPAQi. El diálogo se cierra con `true` si se crearon OC nuevas o se quitaron
 * copias duplicadas (para que la lista se recargue) y con `false` en cualquier otro caso.
 */
@Component({
    selector: 'app-almacen-importar-oc-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule
    ],
    templateUrl: './importar-oc-dialog.component.html'
})
export class ImportarOcDialogComponent {
    private readonly _service = inject(AlmacenService);
    private readonly _dialogRef = inject<MatDialogRef<ImportarOcDialogComponent, boolean>>(MatDialogRef);
    private readonly _destroyRef = inject(DestroyRef);

    readonly diasMin = DIAS_IMPORTACION_MIN;
    readonly diasMax = DIAS_IMPORTACION_MAX;

    dias: number | null = DIAS_IMPORTACION_OMISION;
    importando = false;
    resultado: ImportacionOcResultado | null = null;
    errorDias: string | null = null;
    errorMensaje: string | null = null;

    importar(): void {
        if (this.importando) {
            return;
        }
        if (!this._diasValidos(this.dias)) {
            this.errorDias = `Escribe un número entero de días entre ${DIAS_IMPORTACION_MIN} y ${DIAS_IMPORTACION_MAX}.`;
            return;
        }

        this.errorDias = null;
        this.errorMensaje = null;
        this.resultado = null;
        this.importando = true;
        this._service
            .importarOcContpaqi(this.dias)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (resultado) => {
                    this.resultado = resultado;
                    this.importando = false;
                },
                error: (err) => {
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudieron importar las órdenes de compra de CONTPAQi.');
                    this.importando = false;
                }
            });
    }

    cerrar(): void {
        this._dialogRef.close((this.resultado?.nuevas ?? 0) > 0 || (this.resultado?.depuradas ?? 0) > 0);
    }

    private _diasValidos(valor: number | null): valor is number {
        return (
            typeof valor === 'number' &&
            Number.isInteger(valor) &&
            valor >= DIAS_IMPORTACION_MIN &&
            valor <= DIAS_IMPORTACION_MAX
        );
    }
}
