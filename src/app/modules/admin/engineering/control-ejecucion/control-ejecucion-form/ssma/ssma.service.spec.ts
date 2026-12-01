import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'environments/environment';
import { AbstractControl } from '@angular/forms';
import { SsmaService } from './ssma.service';
import { ahoraMx, formatearTamano, mxAUtc, puedeEditarIncidente, resueltoExigeSolucion, utcAMx } from './ssma-utils';

describe('SsmaService', () => {
    let service: SsmaService;
    let http: HttpTestingController;
    const base = `${environment.apiUrl}/SeguimientoEjecucion`;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
        service = TestBed.inject(SsmaService);
        http = TestBed.inject(HttpTestingController);
    });
    afterEach(() => http.verify());

    it('Catalogos_y_listado_con_filtros', () => {
        service.catalogos().subscribe();
        http.expectOne(`${base}/ssma/catalogos`).flush({ tipos: [], gravedades: [], estatus: [] });

        service.listar(7, { estatus: 'Abierto', texto: 'fuga', page: 2, size: 10 }).subscribe();
        const req = http.expectOne((r) => r.url === `${base}/7/ssma/incidentes`);
        expect(req.request.params.get('estatus')).toBe('Abierto');
        expect(req.request.params.get('texto')).toBe('fuga');
        expect(req.request.params.get('page')).toBe('2');
        expect(req.request.params.get('size')).toBe('10');
        req.flush({ total: 0, items: [] });
    });

    it('El_listado_sin_filtros_no_manda_parametros_vacios', () => {
        service.listar(7).subscribe();
        const req = http.expectOne((r) => r.url === `${base}/7/ssma/incidentes`);
        expect(req.request.params.has('estatus')).toBeFalse();
        expect(req.request.params.has('texto')).toBeFalse();
        expect(req.request.params.get('page')).toBe('1');
        req.flush({ total: 0, items: [] });
    });

    it('Crear_actualizar_y_baja_usan_las_rutas_del_contrato', () => {
        const dto: any = { titulo: 'x' };
        service.crear(7, dto).subscribe();
        expect(http.expectOne(`${base}/7/ssma/incidentes`).request.method).toBe('POST');

        service.actualizar(7, 3, dto).subscribe();
        expect(http.expectOne(`${base}/7/ssma/incidentes/3`).request.method).toBe('PUT');

        service.darDeBaja(7, 3, 'motivo largo aqui').subscribe();
        const del = http.expectOne((r) => r.url === `${base}/7/ssma/incidentes/3`);
        expect(del.request.method).toBe('DELETE');
        expect(del.request.params.get('motivo')).toBe('motivo largo aqui');
    });

    it('Adjuntos_van_por_multipart_y_se_descargan_como_blob_con_sesion', () => {
        const f = new File(['x'], 'foto.png');
        service.subirArchivo(7, 3, f, 'evidencia').subscribe();
        const sub = http.expectOne(`${base}/7/ssma/incidentes/3/archivos`);
        const form = sub.request.body as FormData;
        expect((form.get('archivo') as File).name).toBe('foto.png');
        expect(form.get('comentario')).toBe('evidencia');

        service.descargarArchivo(7, 3, 9).subscribe();
        const desc = http.expectOne(`${base}/7/ssma/incidentes/3/archivos/9/descargar`);
        expect(desc.request.responseType).toBe('blob');

        service.darDeBajaArchivo(7, 3, 9, 'motivo largo aqui').subscribe();
        expect(http.expectOne((r) => r.url === `${base}/7/ssma/incidentes/3/archivos/9`).request.method).toBe('DELETE');
    });

    it('Similares_busca_en_todos_los_proyectos_con_texto_y_maximo', () => {
        service.similares('fuga de aceite', 3).subscribe();
        const req = http.expectOne((r) => r.url === `${base}/ssma/incidentes/similares`);
        expect(req.request.params.get('texto')).toBe('fuga de aceite');
        expect(req.request.params.get('max')).toBe('3');
        req.flush([]);
    });
});

describe('ssma-utils', () => {
    afterEach(() => { try { localStorage.removeItem('userInformation'); } catch { /* */ } });

    it('Hora_de_Mexico_a_UTC_y_de_regreso', () => {
        expect(mxAUtc('2026-12-01T09:30')).toBe('2026-12-01T15:30:00.000Z');
        expect(utcAMx('2026-12-01T15:30:00Z')).toBe('2026-12-01T09:30');
        expect(utcAMx(mxAUtc('2026-07-15T23:45'))).toBe('2026-07-15T23:45'); // cruza el día en UTC
    });

    it('Ahora_en_Mexico_tiene_el_formato_de_datetime_local', () => {
        expect(ahoraMx()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    });

    it('Resuelto_exige_solucion_de_10_caracteres', () => {
        const grupo = (estatus: string, solucion: string) =>
            ({ get: (k: string) => ({ value: k === 'estatus' ? estatus : solucion }) } as unknown as AbstractControl);
        expect(resueltoExigeSolucion(grupo('Resuelto', 'corto'))).toEqual({ solucionRequerida: true });
        expect(resueltoExigeSolucion(grupo('Resuelto', 'Se cambió el empaque y se limpió'))).toBeNull();
        expect(resueltoExigeSolucion(grupo('Abierto', ''))).toBeNull();
    });

    it('Edita_quien_lo_capturo_o_un_admin', () => {
        localStorage.setItem('userInformation', JSON.stringify({ usuario: { id: 5 }, roles: ['Ventas'] }));
        expect(puedeEditarIncidente(5)).toBeTrue();
        expect(puedeEditarIncidente(6)).toBeFalse();
        expect(puedeEditarIncidente(null)).toBeFalse();

        localStorage.setItem('userInformation', JSON.stringify({ usuario: { id: 5 }, roles: ['Admin'] }));
        expect(puedeEditarIncidente(6)).toBeTrue();
    });

    it('Tamano_legible', () => {
        expect(formatearTamano(500)).toBe('500 B');
        expect(formatearTamano(2048)).toBe('2.0 KB');
        expect(formatearTamano(5 * 1024 * 1024)).toBe('5.0 MB');
    });
});
