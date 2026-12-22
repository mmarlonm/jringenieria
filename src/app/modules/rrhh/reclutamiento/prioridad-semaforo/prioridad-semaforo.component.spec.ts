import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { PrioridadRequisicion } from '../reclutamiento.types';
import { PrioridadSemaforoComponent } from './prioridad-semaforo.component';

describe('PrioridadSemaforoComponent', () => {
    let fixture: ComponentFixture<PrioridadSemaforoComponent>;
    let emitidas: PrioridadRequisicion[];

    function montar(prioridad: string, estatus = 'Publicada'): HTMLElement {
        fixture.componentRef.setInput('prioridad', prioridad);
        fixture.componentRef.setInput('estatus', estatus);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    function abrirMenu(el: HTMLElement): HTMLElement[] {
        (el.querySelector('[data-testid="prioridad-boton"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        return Array.from(document.body.querySelectorAll<HTMLElement>('[data-testid^="prioridad-opcion-"]'));
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [PrioridadSemaforoComponent, MatIconTestingModule, NoopAnimationsModule]
        }).compileComponents();
        fixture = TestBed.createComponent(PrioridadSemaforoComponent);
        emitidas = [];
        fixture.componentInstance.cambiar.subscribe((p) => emitidas.push(p));
    });

    afterEach(() => {
        fixture.destroy();
        document.body.querySelectorAll('.cdk-overlay-container .mat-mdc-menu-panel').forEach((n) => n.remove());
    });

    it('en una vacante abierta muestra la prioridad con su color', () => {
        const el = montar('Alta');
        const boton = el.querySelector('[data-testid="prioridad-boton"]')!;
        expect(boton.textContent).toContain('Alta');
        expect(boton.querySelector('[data-testid="prioridad-punto"]')!.className).toContain('bg-red-500');
    });

    it('Media sale en ámbar y Baja en verde', () => {
        expect(montar('Media').querySelector('[data-testid="prioridad-punto"]')!.className).toContain('bg-amber-500');
        fixture.componentRef.setInput('prioridad', 'Baja');
        fixture.detectChanges();
        expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="prioridad-punto"]')!.className).toContain('bg-emerald-500');
    });

    it('una prioridad desconocida se muestra como Media', () => {
        const el = montar('');
        expect(el.querySelector('[data-testid="prioridad-boton"]')!.textContent).toContain('Media');
    });

    it('al abrir el menú ofrece las tres prioridades en orden', () => {
        const opciones = abrirMenu(montar('Media'));
        expect(opciones.map((o) => o.getAttribute('data-testid'))).toEqual([
            'prioridad-opcion-Alta',
            'prioridad-opcion-Media',
            'prioridad-opcion-Baja'
        ]);
    });

    it('elegir otra prioridad la emite', () => {
        const opciones = abrirMenu(montar('Media'));
        opciones[0].click();
        expect(emitidas).toEqual(['Alta']);
    });

    it('elegir la prioridad que ya tiene no emite nada', () => {
        const opciones = abrirMenu(montar('Media'));
        opciones[1].click();
        expect(emitidas).toEqual([]);
    });

    it('una vacante cubierta o cancelada no tiene semáforo ni se puede cambiar', () => {
        for (const estatus of ['Cubierta', 'Cancelada']) {
            const el = montar('Alta', estatus);
            expect(el.querySelector('[data-testid="prioridad-boton"]')).withContext(estatus).toBeNull();
            expect(el.querySelector('[data-testid="prioridad-cerrada"]')!.textContent).withContext(estatus).toContain('—');
        }
        expect(emitidas).toEqual([]);
    });
});
