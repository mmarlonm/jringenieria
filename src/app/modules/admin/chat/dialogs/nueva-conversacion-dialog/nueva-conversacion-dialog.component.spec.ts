import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ChatStore } from '../../chat.store';
import { NuevaConversacionDialogComponent } from './nueva-conversacion-dialog.component';

describe('NuevaConversacionDialogComponent', () => {
    let ref: jasmine.SpyObj<MatDialogRef<NuevaConversacionDialogComponent>>;

    function crear(data: { modo: 'directo' | 'grupo' | 'agregar'; excluir?: number[] }): ComponentFixture<NuevaConversacionDialogComponent> {
        ref = jasmine.createSpyObj('MatDialogRef', ['close']);
        const store = jasmine.createSpyObj<ChatStore>('ChatStore', ['contactos']);
        store.contactos.and.returnValue(of([{ id: 1, nombre: 'Ana' }, { id: 2, nombre: 'Beto' }, { id: 3, nombre: 'Caro' }]));
        TestBed.configureTestingModule({
            imports: [NuevaConversacionDialogComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ChatStore, useValue: store }, { provide: MatDialogRef, useValue: ref }, { provide: MAT_DIALOG_DATA, useValue: data }]
        });
        const f = TestBed.createComponent(NuevaConversacionDialogComponent);
        f.detectChanges();
        return f;
    }
    const clic = (f: ComponentFixture<unknown>, id: string) => (f.nativeElement.querySelector(`[data-testid="${id}"]`) as HTMLElement).click();

    it('grupo exige nombre y al menos una persona', () => {
        const f = crear({ modo: 'grupo' });
        const crearBtn = () => f.nativeElement.querySelector('[data-testid="dialogo-aceptar"]') as HTMLButtonElement;
        f.detectChanges();
        expect(crearBtn().disabled).toBeTrue();

        f.componentInstance.nombre = 'Obra norte';
        f.detectChanges();
        expect(crearBtn().disabled).toBeTrue(); // sin personas

        clic(f, 'contacto-2');
        f.detectChanges();
        expect(crearBtn().disabled).toBeFalse();
        crearBtn().click();
        expect(ref.close).toHaveBeenCalledWith({ nombre: 'Obra norte', miembros: [2] });
    });

    it('directo cierra con la persona elegida', () => {
        const f = crear({ modo: 'directo' });
        clic(f, 'contacto-3');
        expect(ref.close).toHaveBeenCalledWith({ usuarioId: 3 });
    });

    it('agregar excluye a quienes ya están', () => {
        const f = crear({ modo: 'agregar', excluir: [1, 2] });
        expect(f.nativeElement.querySelector('[data-testid="contacto-1"]')).toBeNull();
        clic(f, 'contacto-3');
        f.detectChanges();
        (f.nativeElement.querySelector('[data-testid="dialogo-aceptar"]') as HTMLElement).click();
        expect(ref.close).toHaveBeenCalledWith({ usuarioIds: [3] });
    });
});
