import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Subject, of, throwError } from 'rxjs';
import { AlmacenDialogComponent, AlmacenDialogData, AlmacenDialogResult } from '../almacen-dialog/almacen-dialog.component';
import { AlmacenService } from '../almacen.service';
import { Almacen, AlmacenPermisos } from '../almacen.types';
import { MotivoDialogResult } from '../motivo-dialog/motivo-dialog.component';
import { CatalogoAlmacenesComponent } from './catalogo-almacenes.component';

const ALMACENES: Almacen[] = [
    { idAlmacen: 1, codigoContpaq: 1, nombre: 'Almacén Central', sucursal: 'Querétaro', activo: true },
    { idAlmacen: 2, codigoContpaq: 2, nombre: 'Bodega Norte', sucursal: null, activo: true },
    { idAlmacen: 3, codigoContpaq: null, nombre: 'Taller Móvil', sucursal: 'Monterrey', activo: false }
];

const PERMISOS: AlmacenPermisos = {
    registrar: false,
    autorizar: false,
    compromisos: false,
    devoluciones: false,
    reflejo: false,
    alertas: false,
    catalogo: true,
    facturasRegistrar: false,
    facturasRevisar: false,
    importar: false
};

describe('CatalogoAlmacenesComponent (G5)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(
        opciones: { permisos?: Partial<AlmacenPermisos>; almacenes?: Almacen[] | HttpErrorResponse } = {}
    ): Promise<{ fixture: ComponentFixture<CatalogoAlmacenesComponent>; cmp: CatalogoAlmacenesComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['catalogoAlmacenes', 'misPermisos', 'actualizarAlmacen']);
        const almacenes = opciones.almacenes ?? ALMACENES;
        servicio.catalogoAlmacenes.and.returnValue(
            almacenes instanceof HttpErrorResponse ? throwError(() => almacenes) : of(almacenes)
        );
        servicio.misPermisos.and.returnValue(of({ ...PERMISOS, ...opciones.permisos }));

        await TestBed.configureTestingModule({
            imports: [CatalogoAlmacenesComponent, NoopAnimationsModule],
            providers: [{ provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(CatalogoAlmacenesComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function ids(fixture: ComponentFixture<CatalogoAlmacenesComponent>, id: string): HTMLElement[] {
        return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
    }

    function texto(fixture: ComponentFixture<CatalogoAlmacenesComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function espiarDialogo(fixture: ComponentFixture<CatalogoAlmacenesComponent>, resultado: unknown): jasmine.Spy {
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, unknown>);
    }

    it('Al_abrir_pide_TODOS_los_almacenes_incluidos_los_inactivos_y_los_lista', async () => {
        const { fixture } = await montar();

        expect(servicio.catalogoAlmacenes).toHaveBeenCalledOnceWith(false);
        expect(ids(fixture, 'fila-almacen').length).toBe(3);
        const t = texto(fixture);
        expect(t).toContain('Almacén Central');
        expect(t).toContain('Taller Móvil');
        expect(ids(fixture, 'estatus-almacen').map((e) => e.textContent!.trim())).toEqual(['Activo', 'Activo', 'Inactivo']);
    });

    it('El_almacen_sin_codigo_de_CONTPAQi_y_sin_sucursal_muestran_guion', async () => {
        const { fixture } = await montar();
        const filas = ids(fixture, 'fila-almacen');

        expect(filas[2].textContent).toContain('—');
        expect(filas[1].textContent).toContain('—');
    });

    it('Con_permiso_ofrece_nuevo_editar_y_activar_o_desactivar', async () => {
        const { fixture } = await montar();

        expect(ids(fixture, 'btn-nuevo-almacen').length).toBe(1);
        expect(ids(fixture, 'btn-editar-almacen').length).toBe(3);
        expect(ids(fixture, 'btn-desactivar-almacen').length).toBe(2);
        expect(ids(fixture, 'btn-activar-almacen').length).toBe(1);
    });

    it('Sin_permiso_solo_se_consulta', async () => {
        const { fixture } = await montar({ permisos: { catalogo: false } });

        expect(ids(fixture, 'fila-almacen').length).toBe(3);
        for (const id of ['btn-nuevo-almacen', 'btn-editar-almacen', 'btn-desactivar-almacen', 'btn-activar-almacen']) {
            expect(ids(fixture, id).length).withContext(id).toBe(0);
        }
    });

    it('El_buscador_filtra_por_nombre_codigo_o_sucursal', async () => {
        const { fixture, cmp } = await montar();

        cmp.busqueda = 'monterrey';
        fixture.detectChanges();
        expect(ids(fixture, 'fila-almacen').length).toBe(1);

        cmp.busqueda = 'bodega';
        fixture.detectChanges();
        expect(ids(fixture, 'fila-almacen').length).toBe(1);

        cmp.busqueda = '2';
        fixture.detectChanges();
        expect(ids(fixture, 'fila-almacen').map((f) => f.textContent).join(' ')).toContain('Bodega Norte');
    });

    it('Ocultar_los_inactivos_los_quita_de_la_lista', async () => {
        const { fixture, cmp } = await montar();

        cmp.mostrarInactivos = false;
        fixture.detectChanges();

        expect(ids(fixture, 'fila-almacen').length).toBe(2);
        expect(texto(fixture)).not.toContain('Taller Móvil');
    });

    it('Si_falla_la_carga_muestra_el_mensaje_y_permite_reintentar', async () => {
        const { fixture } = await montar({
            almacenes: new HttpErrorResponse({ status: 500, error: { mensaje: 'Falló el catálogo.' } })
        });

        expect(ids(fixture, 'error-catalogo')[0].textContent).toContain('Falló el catálogo.');
        expect(ids(fixture, 'fila-almacen').length).toBe(0);
        expect(ids(fixture, 'btn-reintentar-catalogo').length).toBe(1);
    });

    it('Nuevo_abre_el_dialogo_en_alta_y_al_guardar_recarga_y_avisa', async () => {
        const { fixture } = await montar();
        const resultado: AlmacenDialogResult = { almacen: { ...ALMACENES[0], idAlmacen: 9 }, mensaje: 'Se agregó el almacén «X».' };
        const abrir = espiarDialogo(fixture, resultado);
        servicio.catalogoAlmacenes.calls.reset();

        ids(fixture, 'btn-nuevo-almacen')[0].click();
        fixture.detectChanges();

        const [componente, config] = abrir.calls.mostRecent().args;
        expect(componente).toBe(AlmacenDialogComponent);
        expect((config.data as AlmacenDialogData).almacen).toBeNull();
        expect(servicio.catalogoAlmacenes).toHaveBeenCalledOnceWith(false);
        expect(ids(fixture, 'aviso-catalogo')[0].textContent).toContain('Se agregó el almacén «X».');
    });

    it('Un_404_al_editar_muestra_el_mensaje_en_errorAccion_y_recarga', async () => {
        const { fixture, cmp } = await montar();
        const resultado: AlmacenDialogResult = { almacen: null, mensaje: 'El almacén ya no existe.' };
        espiarDialogo(fixture, resultado);
        cmp.avisoMensaje = 'Se guardó el almacén «X».'; // el aviso de éxito de una acción anterior no debe quedarse
        servicio.catalogoAlmacenes.calls.reset();

        ids(fixture, 'btn-editar-almacen')[0].click();
        fixture.detectChanges();

        expect(servicio.catalogoAlmacenes).toHaveBeenCalledOnceWith(false);
        expect(ids(fixture, 'error-catalogo')[0].textContent).toContain('El almacén ya no existe.');
        expect(ids(fixture, 'aviso-catalogo').length).toBe(0);
    });

    it('Editar_abre_el_dialogo_con_ese_almacen', async () => {
        const { fixture } = await montar();
        const abrir = espiarDialogo(fixture, undefined);

        ids(fixture, 'btn-editar-almacen')[1].click();

        expect((abrir.calls.mostRecent().args[1].data as AlmacenDialogData).almacen).toEqual(ALMACENES[1]);
    });

    it('Si_el_dialogo_se_cierra_sin_guardar_no_recarga', async () => {
        const { fixture } = await montar();
        espiarDialogo(fixture, undefined);
        servicio.catalogoAlmacenes.calls.reset();

        ids(fixture, 'btn-editar-almacen')[0].click();

        expect(servicio.catalogoAlmacenes).not.toHaveBeenCalled();
    });

    it('Desactivar_pide_confirmacion_y_manda_el_almacen_completo_con_activo_en_false', async () => {
        const { fixture } = await montar();
        const confirmado: MotivoDialogResult = { confirmado: true, texto: '' };
        espiarDialogo(fixture, confirmado);
        servicio.actualizarAlmacen.and.returnValue(of({ ...ALMACENES[0], activo: false }));
        servicio.catalogoAlmacenes.calls.reset();

        ids(fixture, 'btn-desactivar-almacen')[0].click();
        fixture.detectChanges();

        expect(servicio.actualizarAlmacen).toHaveBeenCalledOnceWith(1, {
            codigoContpaq: 1,
            nombre: 'Almacén Central',
            sucursal: 'Querétaro',
            activo: false
        });
        expect(servicio.catalogoAlmacenes).toHaveBeenCalledTimes(1);
        expect(ids(fixture, 'aviso-catalogo')[0].textContent).toContain('Se desactivó');
    });

    it('Si_se_cancela_la_confirmacion_no_se_desactiva', async () => {
        const { fixture } = await montar();
        espiarDialogo(fixture, undefined);

        ids(fixture, 'btn-desactivar-almacen')[0].click();

        expect(servicio.actualizarAlmacen).not.toHaveBeenCalled();
    });

    it('Activar_no_pide_confirmacion_y_manda_activo_en_true', async () => {
        const { fixture } = await montar();
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open');
        servicio.actualizarAlmacen.and.returnValue(of({ ...ALMACENES[2], activo: true }));

        ids(fixture, 'btn-activar-almacen')[0].click();

        expect(abrir).not.toHaveBeenCalled();
        expect(servicio.actualizarAlmacen).toHaveBeenCalledOnceWith(3, {
            codigoContpaq: null,
            nombre: 'Taller Móvil',
            sucursal: 'Monterrey',
            activo: true
        });
    });

    it('Si_el_API_rechaza_el_cambio_de_estado_muestra_su_mensaje', async () => {
        const { fixture } = await montar();
        servicio.actualizarAlmacen.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'Ya existe un almacén activo con ese código.' } }))
        );

        ids(fixture, 'btn-activar-almacen')[0].click();
        fixture.detectChanges();

        expect(ids(fixture, 'error-catalogo')[0].textContent).toContain('Ya existe un almacén activo con ese código.');
    });

    it('Un_404_al_cambiar_el_estado_muestra_el_mensaje_y_recarga', async () => {
        const { fixture } = await montar();
        servicio.actualizarAlmacen.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'El almacén ya no existe.' } }))
        );
        servicio.catalogoAlmacenes.calls.reset();

        ids(fixture, 'btn-activar-almacen')[0].click();
        fixture.detectChanges();

        expect(servicio.catalogoAlmacenes).toHaveBeenCalledOnceWith(false);
        expect(ids(fixture, 'error-catalogo')[0].textContent).toContain('El almacén ya no existe.');
    });

    it('Mientras_se_cambia_el_estado_un_segundo_clic_no_manda_otra_peticion', async () => {
        const { fixture } = await montar();
        servicio.actualizarAlmacen.and.returnValue(new Subject<Almacen>());

        ids(fixture, 'btn-activar-almacen')[0].click();
        ids(fixture, 'btn-activar-almacen')[0].click();

        expect(servicio.actualizarAlmacen).toHaveBeenCalledTimes(1);
    });

    it('Los_botones_llevan_la_clase_de_48_px', async () => {
        const { fixture } = await montar();

        for (const id of ['btn-nuevo-almacen', 'btn-editar-almacen', 'btn-desactivar-almacen', 'btn-activar-almacen']) {
            expect(ids(fixture, id)[0].className).withContext(id).toContain('min-h-[48px]');
        }
    });
});
