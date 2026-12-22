import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'environments/environment';
import { ReclutamientoService } from './reclutamiento.service';
import { RequisicionDetalle } from './reclutamiento.types';

describe('ReclutamientoService: prioridad de la vacante', () => {
    let servicio: ReclutamientoService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        servicio = TestBed.inject(ReclutamientoService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('cambiarPrioridad hace POST a la vacante con la prioridad elegida', () => {
        let respuesta: RequisicionDetalle | undefined;
        servicio.cambiarPrioridad(42, 'Alta').subscribe((r) => (respuesta = r));

        const peticion = http.expectOne(`${environment.apiUrl}/rrhh/reclutamiento/requisiciones/42/prioridad`);
        expect(peticion.request.method).toBe('POST');
        expect(peticion.request.body).toEqual({ prioridad: 'Alta' });
        peticion.flush({ requisicionId: 42, prioridad: 'Alta' });

        expect(respuesta?.prioridad).toBe('Alta');
    });
});
