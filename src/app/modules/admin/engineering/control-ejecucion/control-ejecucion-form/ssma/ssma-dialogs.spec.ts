import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { SsmaService } from './ssma.service';
import { SsmaIncidentesDialogComponent } from './ssma-incidentes-dialog.component';
import { SsmaIncidenteFormDialogComponent } from './ssma-incidente-form-dialog.component';
import { SsmaRegistroResumenComponent } from './ssma-registro-resumen.component';

const CATALOGOS = {
    tipos: ['Incidente', 'Falla de equipo'],
    gravedades: ['Baja', 'Media', 'Alta', 'Crítica'],
    estatus: ['Abierto', 'Resuelto']
};

const incidente = (extra: any = {}): any => ({
    id: 1, idSeguimiento: 10, fecha: '2026-11-20T15:00:00Z', titulo: 'Fuga de aceite en transformador', tipo: 'Falla de equipo',
    gravedad: 'Alta', estatus: 'Abierto', tieneSolucion: false, totalArchivos: 2, creadoPorUsuarioId: 5, creadoPorNombre: 'Ana',
    fechaRegistro: '2026-11-20T16:00:00Z', ...extra
});

function ssmaSpy(): jasmine.SpyObj<SsmaService> {
    const s = jasmine.createSpyObj<SsmaService>('SsmaService', [
        'catalogos', 'listar', 'obtener', 'crear', 'actualizar', 'darDeBaja', 'subirArchivo', 'descargarArchivo', 'darDeBajaArchivo', 'similares'
    ]);
    s.catalogos.and.returnValue(of(CATALOGOS));
    s.listar.and.returnValue(of({ total: 1, items: [incidente()] }));
    s.similares.and.returnValue(of([]));
    return s;
}

function usuario(id: number, roles: string[] = []): void {
    localStorage.setItem('userInformation', JSON.stringify({ usuario: { id }, roles }));
}

describe('SsmaIncidentesDialogComponent', () => {
    let fixture: ComponentFixture<SsmaIncidentesDialogComponent>;
    let ssma: jasmine.SpyObj<SsmaService>;
    let abrirDialogo: jasmine.Spy;
    const el = () => fixture.nativeElement as HTMLElement;

    async function crear() {
        await TestBed.configureTestingModule({
            imports: [SsmaIncidentesDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: SsmaService, useValue: ssma },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10, proyecto: 'Proyecto Alfa' } },
                { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(SsmaIncidentesDialogComponent);
        abrirDialogo = spyOn((fixture.componentInstance as any)._dialog as MatDialog, 'open').and.returnValue({ afterClosed: () => of(null) } as any);
        fixture.detectChanges();
    }

    beforeEach(() => { ssma = ssmaSpy(); usuario(5); });
    afterEach(() => localStorage.removeItem('userInformation'));

    it('Al_abrir_carga_los_incidentes_del_proyecto_y_los_catalogos', async () => {
        await crear();
        expect(ssma.catalogos).toHaveBeenCalled();
        expect(ssma.listar).toHaveBeenCalledWith(10, jasmine.objectContaining({ page: 1, size: 20 }));
        expect(el().querySelectorAll('[data-testid="incidente"]').length).toBe(1);
        expect(el().textContent).toContain('Fuga de aceite en transformador');
        expect(el().textContent).toContain('Proyecto Alfa');
    });

    it('Sin_incidentes_explica_que_aun_no_hay', async () => {
        ssma.listar.and.returnValue(of({ total: 0, items: [] }));
        await crear();
        expect(el().querySelector('[data-testid="sin-incidentes"]')?.textContent).toContain('Aún no hay incidentes');
    });

    it('Si_el_API_falla_muestra_el_mensaje_y_no_una_lista_vacia', async () => {
        ssma.listar.and.returnValue(throwError(() => ({ error: { mensaje: 'No tienes acceso al módulo.' } })));
        await crear();
        expect(el().querySelector('[data-testid="error-incidentes"]')?.textContent).toContain('No tienes acceso al módulo.');
        expect(el().querySelector('[data-testid="sin-incidentes"]')).toBeNull();
    });

    it('Buscar_espera_a_que_termine_de_escribir_y_vuelve_a_la_primera_pagina', fakeAsync(() => {
        TestBed.configureTestingModule({
            imports: [SsmaIncidentesDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: SsmaService, useValue: ssma },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10 } },
                { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) }
            ]
        });
        fixture = TestBed.createComponent(SsmaIncidentesDialogComponent);
        fixture.detectChanges();
        ssma.listar.calls.reset();

        fixture.componentInstance.alEscribir('fuga');
        fixture.componentInstance.alEscribir('fuga aceite');
        tick(399);
        expect(ssma.listar).not.toHaveBeenCalled();
        tick(1);
        expect(ssma.listar).toHaveBeenCalledTimes(1);
        expect(ssma.listar).toHaveBeenCalledWith(10, jasmine.objectContaining({ texto: 'fuga aceite', page: 1 }));
        flush();
        discardPeriodicTasks();
    }));

    it('Filtrar_por_estatus_recarga_con_ese_estatus', async () => {
        await crear();
        ssma.listar.calls.reset();
        fixture.componentInstance.estatus = 'Resuelto';
        fixture.componentInstance.cargar(1);
        expect(ssma.listar).toHaveBeenCalledWith(10, jasmine.objectContaining({ estatus: 'Resuelto' }));
        expect(fixture.componentInstance.filtrosActivos).toBe(1);
    });

    it('Pagina_cuando_hay_mas_de_20', async () => {
        ssma.listar.and.returnValue(of({ total: 45, items: [incidente()] }));
        await crear();
        ssma.listar.calls.reset();
        (el().querySelector('[data-testid="pagina-siguiente"]') as HTMLButtonElement).click();
        expect(ssma.listar).toHaveBeenCalledWith(10, jasmine.objectContaining({ page: 2 }));
    });

    it('Nuevo_incidente_abre_el_formulario_y_al_guardar_recarga_y_avisa_que_hubo_cambios', async () => {
        await crear();
        abrirDialogo.and.returnValue({ afterClosed: () => of({ id: 9 }) } as any);
        ssma.listar.calls.reset();

        (el().querySelector('[data-testid="nuevo-incidente"]') as HTMLButtonElement).click();

        expect(abrirDialogo).toHaveBeenCalledWith(SsmaIncidenteFormDialogComponent, jasmine.objectContaining({
            data: jasmine.objectContaining({ idSeguimiento: 10, incidente: null })
        }));
        expect(ssma.listar).toHaveBeenCalled();
        const ref = TestBed.inject(MatDialogRef) as jasmine.SpyObj<MatDialogRef<any>>;
        fixture.componentInstance.cerrar();
        expect(ref.close).toHaveBeenCalledWith(true);
    });

    it('Cerrar_sin_cambios_devuelve_false', async () => {
        await crear();
        const ref = TestBed.inject(MatDialogRef) as jasmine.SpyObj<MatDialogRef<any>>;
        fixture.componentInstance.cerrar();
        expect(ref.close).toHaveBeenCalledWith(false);
    });

    it('Solo_quien_lo_capturo_o_un_admin_ve_editar_y_dar_de_baja', async () => {
        usuario(99);
        await crear();
        expect(el().querySelector('[data-testid="baja-incidente"]')).toBeNull();
        fixture.destroy();
        TestBed.resetTestingModule();

        usuario(99, ['Admin']);
        ssma = ssmaSpy();
        await crear();
        expect(el().querySelector('[data-testid="baja-incidente"]')).toBeTruthy();
    });

    it('Dar_de_baja_pide_motivo_y_recarga', async () => {
        await crear();
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: 'Se capturó en el proyecto equivocado' } as any));
        ssma.darDeBaja.and.returnValue(of(undefined as any));
        ssma.listar.calls.reset();

        await fixture.componentInstance.darDeBaja(incidente());

        expect(ssma.darDeBaja).toHaveBeenCalledWith(10, 1, 'Se capturó en el proyecto equivocado');
        expect(ssma.listar).toHaveBeenCalled();
    });

    it('Dar_de_baja_cancelado_no_llama_al_API', async () => {
        await crear();
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: undefined } as any));
        await fixture.componentInstance.darDeBaja(incidente());
        expect(ssma.darDeBaja).not.toHaveBeenCalled();
    });
});

describe('SsmaIncidenteFormDialogComponent', () => {
    let fixture: ComponentFixture<SsmaIncidenteFormDialogComponent>;
    let component: SsmaIncidenteFormDialogComponent;
    let ssma: jasmine.SpyObj<SsmaService>;
    let ref: jasmine.SpyObj<MatDialogRef<any>>;
    const el = () => fixture.nativeElement as HTMLElement;

    async function crear(data: any) {
        await TestBed.configureTestingModule({
            imports: [SsmaIncidenteFormDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: SsmaService, useValue: ssma },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10, catalogos: CATALOGOS, ...data } },
                { provide: MatDialogRef, useValue: ref }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(SsmaIncidenteFormDialogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    }

    function llenar(extra: any = {}) {
        component.form.patchValue({
            titulo: 'Fuga de aceite', tipo: 'Falla de equipo', gravedad: 'Alta', estatus: 'Abierto',
            descripcion: 'Se detectó una fuga de aceite en el transformador T-2', ...extra
        });
    }

    beforeEach(() => {
        ssma = ssmaSpy();
        ref = jasmine.createSpyObj('MatDialogRef', ['close']);
        usuario(5);
    });
    afterEach(() => localStorage.removeItem('userInformation'));

    it('Con_datos_invalidos_no_guarda_y_marca_los_errores', async () => {
        await crear({});
        component.guardar();
        expect(ssma.crear).not.toHaveBeenCalled();
        expect(component.form.get('titulo')?.touched).toBeTrue();
    });

    it('Guarda_un_incidente_nuevo_con_la_fecha_en_UTC_y_cierra_con_el_resultado', async () => {
        ssma.crear.and.returnValue(of({ id: 9, archivos: [] } as any));
        await crear({});
        llenar({ fecha: '2026-11-20T09:00', causa: '  desgaste  ', solucionAplicada: '' });

        component.guardar();

        const dto = ssma.crear.calls.mostRecent().args[1];
        expect(ssma.crear.calls.mostRecent().args[0]).toBe(10);
        expect(dto.fecha).toBe('2026-11-20T15:00:00.000Z');
        expect(dto.titulo).toBe('Fuga de aceite');
        expect(dto.causa).toBe('desgaste');
        expect(dto.solucionAplicada).toBeNull();
        expect(ref.close).toHaveBeenCalledWith(jasmine.objectContaining({ id: 9 }));
    });

    it('Resuelto_sin_solucion_no_guarda_y_avisa', async () => {
        await crear({});
        llenar({ estatus: 'Resuelto', solucionAplicada: 'corta' });
        component.form.get('solucionAplicada')?.markAsTouched();
        fixture.detectChanges();

        component.guardar();

        expect(ssma.crear).not.toHaveBeenCalled();
        fixture.detectChanges();
        expect(el().querySelector('[data-testid="error-solucion"]')).toBeTruthy();
    });

    it('Resuelto_con_solucion_si_guarda', async () => {
        ssma.crear.and.returnValue(of({ id: 9, archivos: [] } as any));
        await crear({});
        llenar({ estatus: 'Resuelto', solucionAplicada: 'Se cambió el empaque y se reapretaron las bridas' });
        component.guardar();
        expect(ssma.crear).toHaveBeenCalled();
    });

    it('Un_error_del_API_se_muestra_y_el_formulario_no_se_cierra', async () => {
        ssma.crear.and.returnValue(throwError(() => ({ error: { mensaje: 'La fecha no puede ser futura.' } })));
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
        await crear({});
        llenar();

        component.guardar();

        expect(fire).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'error', text: 'La fecha no puede ser futura.' }));
        expect(ref.close).not.toHaveBeenCalled();
        expect(component.guardando).toBeFalse();
    });

    it('Muestra_casos_parecidos_mientras_escribe_y_Usar_como_base_llena_la_solucion', fakeAsync(() => {
        ssma.similares.and.returnValue(of([{
            id: 77, idSeguimiento: 3, proyecto: 'Subestación Norte', fecha: '2026-05-01T12:00:00Z', titulo: 'Fuga de aceite',
            tipo: 'Falla de equipo', gravedad: 'Alta', descripcion: 'x', solucionAplicada: 'Se cambió el empaque de la brida', puntaje: 7
        }]));
        TestBed.configureTestingModule({
            imports: [SsmaIncidenteFormDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: SsmaService, useValue: ssma },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10, catalogos: CATALOGOS } },
                { provide: MatDialogRef, useValue: ref }
            ]
        });
        fixture = TestBed.createComponent(SsmaIncidenteFormDialogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();

        llenar();
        tick(699);
        expect(ssma.similares).not.toHaveBeenCalled();
        tick(1);
        fixture.detectChanges();

        expect(ssma.similares).toHaveBeenCalledWith(jasmine.stringMatching(/Fuga de aceite/), 3);
        expect(el().querySelectorAll('[data-testid="caso-parecido"]').length).toBe(1);

        (el().querySelector('[data-testid="usar-solucion"]') as HTMLButtonElement).click();
        expect(component.form.get('solucionAplicada')?.value).toBe('Se cambió el empaque de la brida');

        // Si ya había texto, se agrega sin perderlo
        component.form.get('solucionAplicada')?.setValue('Primero se aisló el equipo.');
        component.usarSolucion(component.parecidos[0]);
        expect(component.form.get('solucionAplicada')?.value).toContain('Primero se aisló el equipo.');
        expect(component.form.get('solucionAplicada')?.value).toContain('Subestación Norte');
        flush();
        discardPeriodicTasks();
    }));

    it('Si_la_busqueda_de_casos_falla_no_estorba', fakeAsync(() => {
        ssma.similares.and.returnValue(throwError(() => new Error('x')));
        TestBed.configureTestingModule({
            imports: [SsmaIncidenteFormDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: SsmaService, useValue: ssma },
                { provide: MAT_DIALOG_DATA, useValue: { idSeguimiento: 10, catalogos: CATALOGOS } },
                { provide: MatDialogRef, useValue: ref }
            ]
        });
        fixture = TestBed.createComponent(SsmaIncidenteFormDialogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        llenar();
        tick(700);
        expect(component.parecidos).toEqual([]);
        flush();
        discardPeriodicTasks();
    }));

    it('Los_adjuntos_de_un_incidente_nuevo_se_suben_despues_de_guardarlo_con_su_id', async () => {
        ssma.crear.and.returnValue(of({ id: 9, archivos: [] } as any));
        ssma.subirArchivo.and.returnValue(of({ id: 1, nombreOriginal: 'foto.png' } as any));
        await crear({});
        llenar();
        const foto = new File(['x'], 'foto.png');
        component.alElegirArchivos({ target: { files: [foto], value: 'x' } } as any);
        expect(component.pendientes.length).toBe(1);
        expect(ssma.subirArchivo).not.toHaveBeenCalled();

        component.guardar();

        expect(ssma.subirArchivo).toHaveBeenCalledWith(10, 9, foto);
    });

    it('Editar_carga_el_detalle_con_la_hora_de_Mexico_y_sus_adjuntos', async () => {
        ssma.obtener.and.returnValue(of({
            ...incidente(), descripcion: 'Descripción larga del incidente', causa: 'desgaste', solucionAplicada: 'Se cambió el empaque',
            archivos: [{ id: 4, nombreOriginal: 'evidencia.pdf', tamanoBytes: 1024, contentType: 'application/pdf', fechaSubida: '2026-11-20T16:00:00Z' }]
        } as any));
        await crear({ incidente: incidente() });

        expect(ssma.obtener).toHaveBeenCalledWith(10, 1);
        expect(component.form.get('fecha')?.value).toBe('2026-11-20T09:00');
        expect(component.form.get('titulo')?.value).toBe('Fuga de aceite en transformador');
        expect(component.archivos.length).toBe(1);
        fixture.detectChanges();
        expect(el().querySelectorAll('[data-testid="adjunto"]').length).toBe(1);
        expect(component.soloLectura).toBeFalse();
    });

    it('Quien_no_lo_capturo_lo_ve_en_solo_lectura_sin_guardar_ni_adjuntar', async () => {
        usuario(99);
        ssma.obtener.and.returnValue(of({ ...incidente(), descripcion: 'Descripción larga del incidente', archivos: [] } as any));
        await crear({ incidente: incidente() });
        fixture.detectChanges();

        expect(component.soloLectura).toBeTrue();
        expect(component.form.disabled).toBeTrue();
        expect(el().querySelector('[data-testid="guardar-incidente"]')).toBeNull();
        expect(el().querySelector('[data-testid="input-adjunto"]')).toBeNull();
    });

    it('Subir_un_adjunto_a_un_incidente_existente_lo_agrega_a_la_lista', async () => {
        ssma.obtener.and.returnValue(of({ ...incidente(), descripcion: 'Descripción larga del incidente', archivos: [] } as any));
        ssma.subirArchivo.and.returnValue(of({ id: 8, nombreOriginal: 'foto.png', tamanoBytes: 10, contentType: 'image/png', fechaSubida: '2026-11-20T16:00:00Z' } as any));
        await crear({ incidente: incidente() });

        component.alElegirArchivos({ target: { files: [new File(['x'], 'foto.png')], value: 'x' } } as any);

        expect(ssma.subirArchivo).toHaveBeenCalledWith(10, 1, jasmine.any(File));
        expect(component.archivos.map((a) => a.id)).toEqual([8]);
    });

    it('Un_adjunto_que_falla_avisa_cual_y_no_pierde_los_demas', async () => {
        ssma.obtener.and.returnValue(of({ ...incidente(), descripcion: 'Descripción larga del incidente', archivos: [] } as any));
        ssma.subirArchivo.and.callFake((_s, _i, f: File) => f.name === 'malo.exe'
            ? throwError(() => ({ error: { mensaje: 'La extensión del archivo no está permitida.' } }))
            : of({ id: 8, nombreOriginal: f.name, tamanoBytes: 1, contentType: 'x', fechaSubida: '2026-11-20T16:00:00Z' } as any));
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
        await crear({ incidente: incidente() });

        component.alElegirArchivos({ target: { files: [new File(['x'], 'bien.png'), new File(['x'], 'malo.exe')], value: 'x' } } as any);

        expect(component.archivos.length).toBe(1);
        expect(fire).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'warning', text: jasmine.stringMatching(/malo\.exe.*no está permitida/) }));
    });
});

describe('SsmaRegistroResumenComponent', () => {
    let fixture: ComponentFixture<SsmaRegistroResumenComponent>;
    let ssma: jasmine.SpyObj<SsmaService>;
    let abrir: jasmine.Spy;
    const el = () => fixture.nativeElement as HTMLElement;

    async function crear() {
        await TestBed.configureTestingModule({
            imports: [SsmaRegistroResumenComponent, NoopAnimationsModule],
            providers: [{ provide: SsmaService, useValue: ssma }]
        }).compileComponents();
        abrir = spyOn(TestBed.inject(MatDialog), 'open').and.returnValue({ afterClosed: () => of(false) } as any);
        fixture = TestBed.createComponent(SsmaRegistroResumenComponent);
        fixture.componentRef.setInput('idSeguimiento', 10);
        fixture.componentRef.setInput('proyecto', 'Proyecto Alfa');
        fixture.detectChanges();
    }

    beforeEach(() => { ssma = ssmaSpy(); });

    it('Muestra_el_total_y_los_abiertos', async () => {
        ssma.listar.and.callFake((_id, f: any) => of(f?.estatus === 'Abierto' ? { total: 2, items: [] } : { total: 5, items: [] }));
        await crear();
        expect(el().querySelector('[data-testid="ssma-resumen-texto"]')?.textContent).toContain('5 incidentes');
        expect(el().querySelector('[data-testid="ssma-resumen-texto"]')?.textContent).toContain('2 abiertos');
    });

    it('Singular_y_sin_abiertos', async () => {
        ssma.listar.and.callFake((_id, f: any) => of(f?.estatus === 'Abierto' ? { total: 0, items: [] } : { total: 1, items: [] }));
        await crear();
        const texto = el().querySelector('[data-testid="ssma-resumen-texto"]')?.textContent || '';
        expect(texto).toContain('1 incidente');
        expect(texto).not.toContain('abierto');
    });

    it('Si_el_API_falla_lo_dice_en_lugar_de_mostrar_cero', async () => {
        ssma.listar.and.returnValue(throwError(() => new Error('x')));
        await crear();
        expect(el().querySelector('[data-testid="ssma-resumen-texto"]')?.textContent).toContain('No se pudo leer el registro');
    });

    it('Abrir_el_registro_pasa_el_proyecto_y_recarga_solo_si_hubo_cambios', async () => {
        await crear();
        abrir.and.returnValue({ afterClosed: () => of(true) } as any);
        ssma.listar.calls.reset();

        (el().querySelector('[data-testid="ssma-abrir-registro"]') as HTMLButtonElement).click();

        expect(abrir).toHaveBeenCalledWith(SsmaIncidentesDialogComponent, jasmine.objectContaining({
            data: { idSeguimiento: 10, proyecto: 'Proyecto Alfa' }
        }));
        expect(ssma.listar).toHaveBeenCalledTimes(2);

        abrir.and.returnValue({ afterClosed: () => of(false) } as any);
        ssma.listar.calls.reset();
        (el().querySelector('[data-testid="ssma-abrir-registro"]') as HTMLButtonElement).click();
        expect(ssma.listar).not.toHaveBeenCalled();
    });
});
