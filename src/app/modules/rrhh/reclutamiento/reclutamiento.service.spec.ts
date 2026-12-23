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

describe('ReclutamientoService: CV del candidato como archivo', () => {
    let servicio: ReclutamientoService;
    let http: HttpTestingController;
    const base = `${environment.apiUrl}/rrhh/reclutamiento/candidatos`;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        servicio = TestBed.inject(ReclutamientoService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    const archivo = () => new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });

    it('extraerTextoCv envía el archivo como multipart en el campo "archivo"', () => {
        servicio.extraerTextoCv(archivo()).subscribe();

        const peticion = http.expectOne(`${base}/cv/extraer-texto`);
        expect(peticion.request.method).toBe('POST');
        expect((peticion.request.body as FormData).get('archivo')).toEqual(jasmine.any(File));
        peticion.flush({ texto: 'hola', caracteres: 4, truncado: false, sinTexto: false });
    });

    it('subirCv hace POST al candidato con el archivo', () => {
        servicio.subirCv(7, archivo()).subscribe();

        const peticion = http.expectOne(`${base}/7/cv`);
        expect(peticion.request.method).toBe('POST');
        expect(((peticion.request.body as FormData).get('archivo') as File).name).toBe('cv.pdf');
        peticion.flush({ nombre: 'cv.pdf', tamano: 8, fecha: '2026-12-22T10:00:00' });
    });

    it('descargarCv pide el archivo como blob (con sesión, nunca por URL directa)', () => {
        let recibido: Blob | undefined;
        servicio.descargarCv(7).subscribe((b) => (recibido = b));

        const peticion = http.expectOne(`${base}/7/cv`);
        expect(peticion.request.method).toBe('GET');
        expect(peticion.request.responseType).toBe('blob');
        peticion.flush(new Blob(['x']));
        expect(recibido?.size).toBe(1);
    });

    it('eliminarCv hace DELETE al CV del candidato', () => {
        servicio.eliminarCv(7).subscribe();

        const peticion = http.expectOne(`${base}/7/cv`);
        expect(peticion.request.method).toBe('DELETE');
        peticion.flush(null, { status: 204, statusText: 'No Content' });
    });
});
