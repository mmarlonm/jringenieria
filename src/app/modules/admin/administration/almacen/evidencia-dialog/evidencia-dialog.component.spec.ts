import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { ArchivoEvidencia } from '../almacen.types';
import { EvidenciaDialogComponent, EvidenciaDialogData, EvidenciaDialogResult } from './evidencia-dialog.component';

const ARCHIVOS: ArchivoEvidencia[] = [
    { nombre: 'remision.pdf', tamanoBytes: 2048, fechaUtc: '2026-12-22T16:30:00Z' },
    { nombre: 'foto.jpg', tamanoBytes: 3 * 1024 * 1024, fechaUtc: '2026-12-22T16:45:00Z' }
];

describe('EvidenciaDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<EvidenciaDialogComponent, EvidenciaDialogResult>>;
    let clicEnElFondo: Subject<MouseEvent>;
    let teclasPulsadas: Subject<KeyboardEvent>;

    async function montar(
        opciones: { puedeGestionar?: boolean; listado?: ArchivoEvidencia[] | 'error' } = {}
    ): Promise<{ fixture: ComponentFixture<EvidenciaDialogComponent>; cmp: EvidenciaDialogComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'listarArchivos',
            'subirArchivo',
            'descargarArchivo',
            'eliminarArchivo'
        ]);
        const listado = opciones.listado ?? ARCHIVOS;
        servicio.listarArchivos.and.returnValue(
            listado === 'error'
                ? throwError(() => new HttpErrorResponse({ status: 500, error: { mensaje: 'Falló el listado.' } }))
                : of(listado)
        );
        dialogRef = jasmine.createSpyObj<MatDialogRef<EvidenciaDialogComponent, EvidenciaDialogResult>>('MatDialogRef', [
            'close',
            'backdropClick',
            'keydownEvents'
        ]);
        dialogRef.disableClose = false;
        clicEnElFondo = new Subject<MouseEvent>();
        teclasPulsadas = new Subject<KeyboardEvent>();
        dialogRef.backdropClick.and.returnValue(clicEnElFondo);
        dialogRef.keydownEvents.and.returnValue(teclasPulsadas);
        const data: EvidenciaDialogData = {
            idRecepcion: 55,
            folioOC: 'OC-1234',
            puedeGestionar: opciones.puedeGestionar ?? true
        };

        await TestBed.configureTestingModule({
            imports: [EvidenciaDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(EvidenciaDialogComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function el(fixture: ComponentFixture<EvidenciaDialogComponent>): HTMLElement {
        return fixture.nativeElement as HTMLElement;
    }

    function porId(fixture: ComponentFixture<EvidenciaDialogComponent>, id: string): HTMLElement | null {
        return el(fixture).querySelector(`[data-testid="${id}"]`);
    }

    function texto(fixture: ComponentFixture<EvidenciaDialogComponent>): string {
        return (el(fixture).textContent ?? '').replace(/\s+/g, ' ');
    }

    /** Simula que la persona eligió un archivo en el <input type="file">. */
    function elegirArchivo(fixture: ComponentFixture<EvidenciaDialogComponent>, id: string, archivo: File): void {
        const input = porId(fixture, id) as HTMLInputElement;
        const lista = new DataTransfer();
        lista.items.add(archivo);
        input.files = lista.files;
        input.dispatchEvent(new Event('change'));
        fixture.detectChanges();
    }

    function archivoDe(nombre: string, bytes = 100): File {
        return new File([new Uint8Array(bytes)], nombre, { type: 'application/octet-stream' });
    }

    it('Al_abrir_lista_la_evidencia_de_la_recepcion', async () => {
        const { fixture } = await montar();

        expect(servicio.listarArchivos).toHaveBeenCalledOnceWith(55);
        const filas = el(fixture).querySelectorAll('[data-testid="fila-archivo"]');
        expect(filas.length).toBe(2);
        const t = texto(fixture);
        expect(t).toContain('OC-1234');
        expect(t).toContain('remision.pdf');
        expect(t).toContain('2.0 KB');
        expect(t).toContain('3.0 MB');
        // 16:30 UTC = 10:30 en la hora de México (-0600)
        expect(t).toContain('22/12/2026 10:30');
    });

    it('Sin_archivos_muestra_el_aviso_y_no_ofrece_ver_ni_eliminar', async () => {
        const { fixture } = await montar({ listado: [] });

        expect(porId(fixture, 'sin-archivos')).not.toBeNull();
        expect(porId(fixture, 'btn-ver-archivo')).toBeNull();
        expect(porId(fixture, 'btn-eliminar-archivo')).toBeNull();
    });

    it('Si_falla_el_listado_muestra_el_mensaje_del_API', async () => {
        const { fixture } = await montar({ listado: 'error' });

        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('Falló el listado.');
        expect(porId(fixture, 'sin-archivos')).toBeNull();
    });

    it('Sin_permiso_solo_se_puede_ver_la_evidencia', async () => {
        const { fixture } = await montar({ puedeGestionar: false });

        expect(porId(fixture, 'input-archivo')).toBeNull();
        expect(porId(fixture, 'input-foto')).toBeNull();
        expect(porId(fixture, 'btn-eliminar-archivo')).toBeNull();
        expect(porId(fixture, 'btn-ver-archivo')).not.toBeNull();
    });

    it('Los_controles_de_captura_aceptan_solo_lo_permitido_y_la_foto_abre_la_camara', async () => {
        const { fixture } = await montar();

        const archivo = porId(fixture, 'input-archivo') as HTMLInputElement;
        expect(archivo.accept).toBe('.jpg,.jpeg,.png,.webp,.pdf');
        const foto = porId(fixture, 'input-foto') as HTMLInputElement;
        expect(foto.accept).toBe('image/*');
        expect(foto.getAttribute('capture')).toBe('environment');
    });

    it('Subir_un_archivo_valido_lo_manda_al_API_y_recarga_la_lista', async () => {
        const { fixture } = await montar();
        servicio.subirArchivo.and.returnValue(of({ nombre: 'nueva.jpg' }));
        const nueva = [...ARCHIVOS, { nombre: 'nueva.jpg', tamanoBytes: 100, fechaUtc: '2026-12-22T17:00:00Z' }];
        servicio.listarArchivos.and.returnValue(of(nueva));

        const archivo = archivoDe('nueva.jpg');
        elegirArchivo(fixture, 'input-archivo', archivo);

        expect(servicio.subirArchivo).toHaveBeenCalledOnceWith(55, archivo);
        expect(servicio.listarArchivos).toHaveBeenCalledTimes(2);
        expect(el(fixture).querySelectorAll('[data-testid="fila-archivo"]').length).toBe(3);
        expect(porId(fixture, 'aviso-evidencia')?.textContent).toContain('nueva.jpg');
    });

    it('Subir_con_la_camara_usa_el_mismo_flujo', async () => {
        const { fixture } = await montar();
        servicio.subirArchivo.and.returnValue(of({ nombre: 'IMG_1.jpg' }));

        const foto = archivoDe('IMG_1.jpg');
        elegirArchivo(fixture, 'input-foto', foto);

        expect(servicio.subirArchivo).toHaveBeenCalledOnceWith(55, foto);
    });

    it('Un_archivo_con_extension_no_permitida_ni_se_manda', async () => {
        const { fixture } = await montar();

        elegirArchivo(fixture, 'input-archivo', archivoDe('virus.exe'));

        expect(servicio.subirArchivo).not.toHaveBeenCalled();
        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('JPG, JPEG, PNG, WEBP o PDF');
    });

    it('Un_archivo_de_mas_de_10_MB_ni_se_manda', async () => {
        const { fixture } = await montar();
        const grande = archivoDe('grande.pdf', 1);
        Object.defineProperty(grande, 'size', { value: 10 * 1024 * 1024 + 1 });

        elegirArchivo(fixture, 'input-archivo', grande);

        expect(servicio.subirArchivo).not.toHaveBeenCalled();
        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('10 MB');
    });

    it('Si_el_API_rechaza_la_subida_muestra_su_mensaje_y_no_recarga', async () => {
        const { fixture } = await montar();
        servicio.subirArchivo.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'La recepción está anulada.' } }))
        );

        elegirArchivo(fixture, 'input-archivo', archivoDe('a.pdf'));

        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('La recepción está anulada.');
        expect(servicio.listarArchivos).toHaveBeenCalledTimes(1);
        expect(porId(fixture, 'aviso-evidencia')).toBeNull();
    });

    it('Mientras_sube_no_deja_elegir_otro_archivo', async () => {
        const { fixture, cmp } = await montar();
        const respuesta = new Subject<{ nombre: string }>();
        servicio.subirArchivo.and.returnValue(respuesta);

        elegirArchivo(fixture, 'input-archivo', archivoDe('a.pdf'));
        expect(cmp.procesando).toBeTrue();
        elegirArchivo(fixture, 'input-foto', archivoDe('b.jpg'));

        expect(servicio.subirArchivo).toHaveBeenCalledTimes(1);
        expect((porId(fixture, 'btn-subir-archivo') as HTMLButtonElement).disabled).toBeTrue();
    });

    it('Ver_baja_el_archivo_por_HttpClient_y_lo_abre_desde_un_blob', async () => {
        const { fixture } = await montar();
        const blob = new Blob(['pdf'], { type: 'application/pdf' });
        servicio.descargarArchivo.and.returnValue(of(blob));
        const crear = spyOn(URL, 'createObjectURL').and.returnValue('blob:evidencia');
        const abrir = spyOn(window, 'open').and.returnValue({} as Window);

        (porId(fixture, 'btn-ver-archivo') as HTMLButtonElement).click();

        expect(servicio.descargarArchivo).toHaveBeenCalledOnceWith(55, 'remision.pdf');
        expect(crear).toHaveBeenCalledWith(blob);
        expect(abrir).toHaveBeenCalledWith('blob:evidencia', '_blank');
    });

    it('Si_el_navegador_bloquea_la_ventana_lo_avisa', async () => {
        const { fixture } = await montar();
        servicio.descargarArchivo.and.returnValue(of(new Blob(['x'])));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:x');
        spyOn(window, 'open').and.returnValue(null);

        (porId(fixture, 'btn-ver-archivo') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('bloqueó');
    });

    it('Eliminar_pide_confirmacion_y_borra_el_archivo_elegido', async () => {
        const { fixture } = await montar();
        const dialogo = fixture.debugElement.injector.get(MatDialog);
        const abrir = spyOn(dialogo, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: '' })
        } as never);
        servicio.eliminarArchivo.and.returnValue(of(undefined));
        servicio.listarArchivos.and.returnValue(of([ARCHIVOS[1]]));

        (el(fixture).querySelectorAll('[data-testid="btn-eliminar-archivo"]')[0] as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(abrir).toHaveBeenCalledTimes(1);
        expect(servicio.eliminarArchivo).toHaveBeenCalledOnceWith(55, 'remision.pdf');
        expect(el(fixture).querySelectorAll('[data-testid="fila-archivo"]').length).toBe(1);
    });

    it('Si_se_cancela_la_confirmacion_no_se_borra_nada', async () => {
        const { fixture } = await montar();
        const dialogo = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialogo, 'open').and.returnValue({ afterClosed: () => of(undefined) } as never);

        (porId(fixture, 'btn-eliminar-archivo') as HTMLButtonElement).click();

        expect(servicio.eliminarArchivo).not.toHaveBeenCalled();
    });

    it('Si_el_archivo_ya_no_existe_al_borrarlo_recarga_la_lista', async () => {
        const { fixture } = await montar();
        const dialogo = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialogo, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: '' })
        } as never);
        servicio.eliminarArchivo.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'El archivo no existe.' } }))
        );
        servicio.listarArchivos.and.returnValue(of([ARCHIVOS[1]]));

        (porId(fixture, 'btn-eliminar-archivo') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(servicio.listarArchivos).toHaveBeenCalledTimes(2);
        expect(el(fixture).querySelectorAll('[data-testid="fila-archivo"]').length).toBe(1);
        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('El archivo no existe.');
    });

    it('Cerrar_devuelve_el_total_de_archivos_para_actualizar_el_contador', async () => {
        const { fixture } = await montar();

        (porId(fixture, 'btn-cerrar-evidencia') as HTMLButtonElement).click();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ total: 2 });
    });

    it('Si_el_listado_fallo_no_se_devuelve_un_total_falso', async () => {
        const { cmp } = await montar({ listado: 'error' });

        cmp.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(undefined);
    });

    it('No_se_puede_cerrar_mientras_sube', async () => {
        const { cmp } = await montar();
        cmp.procesando = true;

        cmp.cerrar();

        expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('Si_el_archivo_ya_no_existe_al_verlo_muestra_el_mensaje_del_API_y_recarga_la_lista', async () => {
        const { fixture } = await montar();
        servicio.descargarArchivo.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'El archivo no se encontró.' } }))
        );
        servicio.listarArchivos.and.returnValue(of([ARCHIVOS[1]]));

        (porId(fixture, 'btn-ver-archivo') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(servicio.listarArchivos).toHaveBeenCalledTimes(2);
        expect(el(fixture).querySelectorAll('[data-testid="fila-archivo"]').length).toBe(1);
        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('El archivo no se encontró.');
    });

    it('El_dialogo_no_se_cierra_solo_por_fuera_o_con_Escape_y_ambos_pasan_por_cerrar', async () => {
        await montar();

        expect(dialogRef.disableClose).toBeTrue();

        clicEnElFondo.next(new MouseEvent('click'));
        expect(dialogRef.close).toHaveBeenCalledOnceWith({ total: 2 });

        dialogRef.close.calls.reset();
        teclasPulsadas.next(new KeyboardEvent('keydown', { key: 'Enter' }));
        expect(dialogRef.close).not.toHaveBeenCalled();
        teclasPulsadas.next(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(dialogRef.close).toHaveBeenCalledOnceWith({ total: 2 });
    });

    it('Mientras_sube_ni_el_fondo_ni_Escape_cierran_el_dialogo', async () => {
        const { fixture } = await montar();
        servicio.subirArchivo.and.returnValue(new Subject<{ nombre: string }>());
        elegirArchivo(fixture, 'input-archivo', archivoDe('nueva.jpg'));

        clicEnElFondo.next(new MouseEvent('click'));
        teclasPulsadas.next(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('Un_409_al_subir_bloquea_subir_y_eliminar_y_al_cerrar_pide_recargar_la_orden', async () => {
        const { fixture, cmp } = await montar();
        servicio.subirArchivo.and.returnValue(
            throwError(
                () => new HttpErrorResponse({ status: 409, error: { mensaje: 'No se puede subir evidencia a una recepción anulada.' } })
            )
        );

        elegirArchivo(fixture, 'input-archivo', archivoDe('nueva.jpg'));
        fixture.detectChanges();

        expect(porId(fixture, 'error-evidencia')?.textContent).toContain('recepción anulada');
        expect(porId(fixture, 'input-archivo')).toBeNull();
        expect(porId(fixture, 'btn-eliminar-archivo')).toBeNull();
        expect(porId(fixture, 'btn-ver-archivo')).not.toBeNull();

        cmp.cerrar();
        expect(dialogRef.close).toHaveBeenCalledOnceWith({ total: 2, recargarOrden: true });
    });

    it('Un_409_al_eliminar_tambien_pide_recargar_la_orden', async () => {
        const { fixture, cmp } = await montar();
        const dialogo = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialogo, 'open').and.returnValue({ afterClosed: () => of({ confirmado: true, texto: '' }) } as never);
        servicio.eliminarArchivo.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'Recepción anulada.' } }))
        );

        (porId(fixture, 'btn-eliminar-archivo') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(porId(fixture, 'btn-eliminar-archivo')).toBeNull();
        cmp.cerrar();
        expect(dialogRef.close).toHaveBeenCalledOnceWith({ total: 2, recargarOrden: true });
    });

    it('Los_botones_de_accion_llevan_la_clase_de_48_px', async () => {
        const { fixture } = await montar();

        for (const id of ['btn-subir-archivo', 'btn-tomar-foto', 'btn-ver-archivo', 'btn-eliminar-archivo']) {
            expect(porId(fixture, id)!.className).withContext(id).toContain('min-h-[48px]');
        }
    });
});
