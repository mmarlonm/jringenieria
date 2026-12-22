import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PrioridadSemaforoComponent } from '../prioridad-semaforo/prioridad-semaforo.component';
import { ReclutamientoService } from '../reclutamiento.service';
import { RequisicionDetalle, RequisicionResumen } from '../reclutamiento.types';
import { ReclutamientoListaComponent } from './reclutamiento-lista.component';

function vacante(parcial: Partial<RequisicionResumen>): RequisicionResumen {
    return {
        requisicionId: 1,
        folio: 'REQ-2026-0001',
        areaOSolicitante: 'Operaciones',
        puesto: 'Técnico',
        tipo: 'Sustitucion',
        fechaSolicitud: '2026-10-01',
        estatus: 'Publicada',
        prioridad: 'Media',
        diasEnProceso: 20,
        numeroPlazas: 1,
        plazasCubiertas: 0,
        razonSocial: 'JR',
        validacionRrhh: true,
        aprobacionAdminGeneral: true,
        aprobacionDireccion: true,
        totalCandidatos: 0,
        ...parcial
    };
}

describe('ReclutamientoListaComponent: semáforo de prioridades', () => {
    let fixture: ComponentFixture<ReclutamientoListaComponent>;
    let componente: ReclutamientoListaComponent;
    let servicio: jasmine.SpyObj<ReclutamientoService>;

    const LISTA = [
        vacante({ requisicionId: 11, folio: 'REQ-11', puesto: 'Soldador', prioridad: 'Alta' }),
        vacante({ requisicionId: 12, folio: 'REQ-12', puesto: 'Eléctrico', prioridad: 'Baja' }),
        vacante({ requisicionId: 13, folio: 'REQ-13', puesto: 'Chofer', prioridad: 'Alta', estatus: 'Cancelada' })
    ];

    beforeEach(async () => {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', ['listarRequisiciones', 'cambiarPrioridad']);
        servicio.listarRequisiciones.and.returnValue(of(LISTA));
        servicio.cambiarPrioridad.and.returnValue(of({} as RequisicionDetalle));

        await TestBed.configureTestingModule({
            imports: [ReclutamientoListaComponent, MatIconTestingModule, NoopAnimationsModule],
            providers: [provideRouter([]), { provide: ReclutamientoService, useValue: servicio }]
        }).compileComponents();

        fixture = TestBed.createComponent(ReclutamientoListaComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    });

    function semaforos(): PrioridadSemaforoComponent[] {
        return fixture.debugElement.queryAll(By.directive(PrioridadSemaforoComponent)).map((d) => d.componentInstance);
    }

    it('la tabla tiene la columna Prioridad y un semáforo por vacante', () => {
        const el = fixture.nativeElement as HTMLElement;
        const encabezados = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent!.trim());
        expect(encabezados).toContain('Prioridad');
        expect(semaforos().length).toBe(3);
    });

    it('cada semáforo recibe la prioridad y el estatus de su vacante', () => {
        const s = semaforos();
        expect(s.map((x) => x.prioridad)).toEqual(['Alta', 'Baja', 'Alta']);
        expect(s.map((x) => x.estatus)).toEqual(['Publicada', 'Publicada', 'Cancelada']);
    });

    it('explica el orden de atención con una leyenda', () => {
        const leyenda = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="leyenda-prioridad"]')!;
        expect(leyenda.textContent).toContain('Alta');
        expect(leyenda.textContent).toContain('Media');
        expect(leyenda.textContent).toContain('Baja');
        expect(leyenda.textContent!.toLowerCase()).toContain('más antigua');
    });

    it('al cambiar la prioridad desde el semáforo la guarda y recarga la lista en su nuevo orden', () => {
        semaforos()[1].cambiar.emit('Alta');

        expect(servicio.cambiarPrioridad).toHaveBeenCalledOnceWith(12, 'Alta');
        expect(servicio.listarRequisiciones).toHaveBeenCalledTimes(2);
    });

    it('si el API rechaza el cambio avisa con su mensaje y no recarga', () => {
        const aviso = spyOn(window, 'alert');
        servicio.cambiarPrioridad.and.returnValue(
            throwError(() => ({ error: { mensaje: 'No se puede cambiar la prioridad de una vacante cubierta o cancelada.' } }))
        );

        componente.cambiarPrioridad(LISTA[0], 'Baja');

        expect(aviso).toHaveBeenCalledOnceWith('No se puede cambiar la prioridad de una vacante cubierta o cancelada.');
        expect(servicio.listarRequisiciones).toHaveBeenCalledTimes(1);
    });

    it('si el API falla sin mensaje muestra uno genérico', () => {
        const aviso = spyOn(window, 'alert');
        servicio.cambiarPrioridad.and.returnValue(throwError(() => ({ status: 500 })));

        componente.cambiarPrioridad(LISTA[0], 'Baja');

        expect(aviso).toHaveBeenCalledOnceWith('No se pudo cambiar la prioridad de la vacante.');
    });
});
