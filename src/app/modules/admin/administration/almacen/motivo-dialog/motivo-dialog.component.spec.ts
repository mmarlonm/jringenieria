import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import {
    MotivoDialogComponent,
    MotivoDialogData,
    MotivoDialogResult
} from './motivo-dialog.component';

describe('MotivoDialogComponent', () => {
    let dialogRef: jasmine.SpyObj<MatDialogRef<MotivoDialogComponent, MotivoDialogResult>>;

    async function montar(data: MotivoDialogData): Promise<ComponentFixture<MotivoDialogComponent>> {
        dialogRef = jasmine.createSpyObj<MatDialogRef<MotivoDialogComponent, MotivoDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        await TestBed.configureTestingModule({
            imports: [MotivoDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(MotivoDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<MotivoDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('El_motivo_exige_5_caracteres', async () => {
        const fixture = await montar({
            titulo: 'Cerrar saldo de partida',
            etiqueta: 'Motivo de cierre'
        });
        const comp = fixture.componentInstance;

        comp.texto = '  abc  ';
        comp.confirmar();
        fixture.detectChanges();

        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('5 caracteres');

        comp.texto = '  Proveedor descontinuó el producto  ';
        comp.confirmar();
        fixture.detectChanges();

        expect(dialogRef.close).toHaveBeenCalledWith({
            confirmado: true,
            texto: 'Proveedor descontinuó el producto'
        });
    });

    it('Permite_confirmar_sin_texto_cuando_es_opcional_o_solo_confirmacion', async () => {
        const fixture = await montar({
            titulo: 'Reabrir saldo',
            descripcion: '¿Deseas reabrir el saldo de la partida?',
            mostrarCampoTexto: false
        });
        const comp = fixture.componentInstance;

        comp.confirmar();

        expect(dialogRef.close).toHaveBeenCalledWith({
            confirmado: true,
            texto: ''
        });
    });

    it('Rechaza_texto_mayor_al_maximo_permitido', async () => {
        const fixture = await montar({
            titulo: 'Anular recepción',
            etiqueta: 'Motivo de anulación',
            maxCaracteres: 500
        });
        const comp = fixture.componentInstance;

        comp.texto = 'x'.repeat(501);
        comp.confirmar();
        fixture.detectChanges();

        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('500');
    });
});
