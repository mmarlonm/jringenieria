import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { LeadsService } from 'app/modules/admin/crm/leads/leads.service';
import { LigarLeadDialogComponent } from './ligar-lead-dialog.component';

describe('LigarLeadDialogComponent', () => {
    let fixture: ComponentFixture<LigarLeadDialogComponent>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<LigarLeadDialogComponent>>;

    beforeEach(() => {
        dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
        const leads = jasmine.createSpyObj('LeadsService', ['getLeads']);
        leads.getLeads.and.returnValue(of([
            { id: 50, empresa: 'ACME SA', nombreContacto: 'Luis', estatus: 'Oportunidad' },
            { id: 51, empresa: 'ACME Norte', nombreContacto: 'Eva', estatus: 'Descartado' },
            { id: 52, empresa: 'Otra', nombreContacto: 'Mar', estatus: 'Nuevo' }
        ]));
        TestBed.configureTestingModule({
            imports: [LigarLeadDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: LeadsService, useValue: leads },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10, empresa: 'ACME', solicitanteNombre: 'Ana' } }
            ]
        });
        fixture = TestBed.createComponent(LigarLeadDialogComponent);
        fixture.detectChanges();
    });

    const el = (): HTMLElement => fixture.nativeElement;

    it('busca por la empresa del caso y no ofrece leads descartados', () => {
        expect(el().querySelector('[data-testid="ligar-lead-50"]')).not.toBeNull();
        expect(el().querySelector('[data-testid="ligar-lead-51"]')).toBeNull();
        expect(el().querySelector('[data-testid="ligar-lead-52"]')).toBeNull();
    });

    it('Ligar devuelve el lead elegido y Crear devuelve null', () => {
        (el().querySelector('[data-testid="ligar-lead-50"]') as HTMLButtonElement).click();
        expect(dialogRef.close).toHaveBeenCalledWith({ leadId: 50 });

        (el().querySelector('[data-testid="crear-lead-nuevo"]') as HTMLButtonElement).click();
        expect(dialogRef.close).toHaveBeenCalledWith({ leadId: null });
    });
});
