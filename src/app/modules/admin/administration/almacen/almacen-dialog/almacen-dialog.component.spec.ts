import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { Almacen } from '../almacen.types';
import { AlmacenDialogComponent, AlmacenDialogData, AlmacenDialogResult } from './almacen-dialog.component';

const EXISTENTE: Almacen = { idAlmacen: 5, codigoContpaq: 12, nombre: 'Almacén Central', sucursal: 'Querétaro', activo: false };

describe('AlmacenDialogComponent (G5)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<AlmacenDialogComponent, AlmacenDialogResult>>;

    async function montar(almacen: Almacen | null = null): Promise<{
        fixture: ComponentFixture<AlmacenDialogComponent>;
        cmp: AlmacenDialogComponent;
    }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['crearAlmacen', 'actualizarAlmacen']);
        dialogRef = jasmine.createSpyObj<MatDialogRef<AlmacenDialogComponent, AlmacenDialogResult>>('MatDialogRef', ['close']);
        const data: AlmacenDialogData = { almacen };

        await TestBed.configureTestingModule({
            imports: [AlmacenDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(AlmacenDialogComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function texto(fixture: ComponentFixture<AlmacenDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function error(fixture: ComponentFixture<AlmacenDialogComponent>): string {
        return (fixture.nativeElement as HTMLElement).querySelector('[data-testid="error-almacen"]')?.textContent ?? '';
    }

    it('En_alta_el_formulario_esta_vacio_y_dice_Nuevo_almacen', async () => {
        const { fixture, cmp } = await montar();

        expect(texto(fixture)).toContain('Nuevo almacén');
        expect(cmp.nombre).toBe('');
        expect(cmp.codigo).toBeNull();
        expect(cmp.sucursal).toBe('');
    });

    it('En_edicion_precarga_los_datos_del_almacen', async () => {
        const { fixture, cmp } = await montar(EXISTENTE);

        expect(texto(fixture)).toContain('Editar almacén');
        expect(cmp.nombre).toBe('Almacén Central');
        expect(cmp.codigo).toBe(12);
        expect(cmp.sucursal).toBe('Querétaro');
    });

    it('Sin_nombre_no_guarda_y_lo_avisa', async () => {
        const { fixture, cmp } = await montar();
        cmp.nombre = '   ';

        cmp.guardar();
        fixture.detectChanges();

        expect(servicio.crearAlmacen).not.toHaveBeenCalled();
        expect(error(fixture)).toContain('nombre');
    });

    it('Un_nombre_o_sucursal_de_mas_de_100_caracteres_no_se_manda', async () => {
        const { fixture, cmp } = await montar();
        cmp.nombre = 'x'.repeat(101);
        cmp.guardar();
        fixture.detectChanges();
        expect(error(fixture)).toContain('100');

        cmp.nombre = 'Bueno';
        cmp.sucursal = 'y'.repeat(101);
        cmp.guardar();
        fixture.detectChanges();
        expect(error(fixture)).toContain('100');
        expect(servicio.crearAlmacen).not.toHaveBeenCalled();
    });

    it('El_codigo_de_CONTPAQi_debe_ser_un_entero_positivo', async () => {
        const { fixture, cmp } = await montar();
        cmp.nombre = 'Bodega';

        for (const invalido of [-1, 0, 1.5]) {
            cmp.codigo = invalido;
            cmp.guardar();
            fixture.detectChanges();
            expect(error(fixture)).withContext(String(invalido)).toContain('código');
        }
        expect(servicio.crearAlmacen).not.toHaveBeenCalled();
    });

    it('Alta_valida_manda_el_cuerpo_limpio_y_cierra_con_el_almacen_creado', async () => {
        const { cmp } = await montar();
        const creado: Almacen = { idAlmacen: 9, codigoContpaq: 12, nombre: 'Almacén Central', sucursal: null, activo: true };
        servicio.crearAlmacen.and.returnValue(of(creado));
        cmp.nombre = '  Almacén Central ';
        cmp.codigo = 12;
        cmp.sucursal = '   ';

        cmp.guardar();

        expect(servicio.crearAlmacen).toHaveBeenCalledOnceWith({ codigoContpaq: 12, nombre: 'Almacén Central', sucursal: null });
        expect(dialogRef.close).toHaveBeenCalledOnceWith({ almacen: creado, mensaje: 'Se agregó el almacén «Almacén Central».' });
    });

    it('Alta_sin_codigo_manda_codigo_nulo', async () => {
        const { cmp } = await montar();
        servicio.crearAlmacen.and.returnValue(of({ ...EXISTENTE, codigoContpaq: null }));
        cmp.nombre = 'Solo del portal';

        cmp.guardar();

        expect(servicio.crearAlmacen.calls.mostRecent().args[0].codigoContpaq).toBeNull();
    });

    it('Edicion_conserva_el_estado_activo_y_vaciar_la_sucursal_manda_texto_vacio_para_borrarla', async () => {
        const { cmp } = await montar(EXISTENTE);
        servicio.actualizarAlmacen.and.returnValue(of({ ...EXISTENTE, sucursal: null }));
        cmp.sucursal = '';

        cmp.guardar();

        // El API trata `null` como «no cambiar»: para borrar la sucursal hay que mandar texto vacío.
        expect(servicio.actualizarAlmacen).toHaveBeenCalledOnceWith(5, {
            codigoContpaq: 12,
            nombre: 'Almacén Central',
            sucursal: '',
            activo: false
        });
        expect(dialogRef.close.calls.mostRecent().args[0]?.mensaje).toBe('Se guardaron los cambios de «Almacén Central».');
    });

    it('Si_el_nombre_o_el_codigo_ya_existen_muestra_el_mensaje_del_API_y_no_cierra', async () => {
        const { fixture, cmp } = await montar();
        servicio.crearAlmacen.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'Ya existe un almacén con ese nombre.' } }))
        );
        cmp.nombre = 'Repetido';

        cmp.guardar();
        fixture.detectChanges();

        expect(error(fixture)).toContain('Ya existe un almacén con ese nombre.');
        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(cmp.enviando).toBeFalse();
    });

    it('Si_el_almacen_ya_no_existe_al_editar_cierra_pidiendo_recargar', async () => {
        const { cmp } = await montar(EXISTENTE);
        servicio.actualizarAlmacen.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'El almacén no existe.' } }))
        );

        cmp.guardar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ almacen: null, mensaje: 'El almacén no existe.' });
    });

    it('Un_segundo_clic_mientras_guarda_no_manda_otra_peticion', async () => {
        const { cmp } = await montar();
        servicio.crearAlmacen.and.returnValue(new Subject<Almacen>());
        cmp.nombre = 'Bodega';

        cmp.guardar();
        cmp.guardar();

        expect(servicio.crearAlmacen).toHaveBeenCalledTimes(1);
    });

    it('Los_botones_llevan_la_clase_de_48_px', async () => {
        const { fixture } = await montar();
        const guardar = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="btn-guardar-almacen"]');

        expect(guardar!.className).toContain('min-h-[48px]');
    });
});
