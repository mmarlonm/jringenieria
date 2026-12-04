import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AnticipoDialogComponent } from './anticipo-dialog.component';

describe('AnticipoDialogComponent', () => {
    function crear(data: any) {
        const dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
        TestBed.configureTestingModule({
            imports: [AnticipoDialogComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        });
        const fixture = TestBed.createComponent(AnticipoDialogComponent);
        fixture.detectChanges();
        return { fixture, component: fixture.componentInstance, dialogRef };
    }

    it('Sin_anticipos_previos_no_muestra_el_aviso_y_propone_el_monto_recibido', () => {
        const { fixture, component } = crear({ monto: 1000 });

        expect(fixture.nativeElement.querySelector('[data-testid="anticipos-previos"]')).toBeNull();
        expect(component.anticipoForm.value.monto).toBe(1000);
    });

    it('Con_anticipos_previos_avisa_cuantos_hay_y_que_el_nuevo_se_suma', () => {
        const { fixture, component } = crear({
            monto: 500,
            moneda: 'MXN',
            anticiposPrevios: [{ monto: 300 }, { monto: 200 }]
        });

        const aviso: HTMLElement = fixture.nativeElement.querySelector('[data-testid="anticipos-previos"]');
        expect(aviso).not.toBeNull();
        expect(aviso.textContent).toContain('2 anticipo(s)');
        expect(aviso.textContent).toContain('se suma a los anteriores');
        expect(component.totalPrevio).toBe(500);
    });

    it('Confirmar_devuelve_solo_el_anticipo_nuevo', () => {
        const { component, dialogRef } = crear({ monto: 250, anticiposPrevios: [{ monto: 300 }] });

        component.onSave();

        expect(dialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({ monto: 250, archivos: [] }));
    });
});
