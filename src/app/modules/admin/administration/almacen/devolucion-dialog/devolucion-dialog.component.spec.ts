import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { devolucionFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { Devolucion } from '../almacen.types';
import {
    DevolucionDialogComponent,
    DevolucionDialogData,
    DevolucionDialogResult
} from './devolucion-dialog.component';

describe('DevolucionDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<DevolucionDialogComponent, DevolucionDialogResult>>;

    async function montar(
        devolucion: Devolucion = devolucionFixture(),
        puedeGestionar = true
    ): Promise<{ fixture: ComponentFixture<DevolucionDialogComponent>; cmp: DevolucionDialogComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['cambiarEstatusDevolucion']);
        dialogRef = jasmine.createSpyObj<MatDialogRef<DevolucionDialogComponent, DevolucionDialogResult>>(
            'MatDialogRef',
            ['close']
        );
        const data: DevolucionDialogData = { devolucion, puedeGestionar };

        await TestBed.configureTestingModule({
            imports: [DevolucionDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(DevolucionDialogComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function texto(fixture: ComponentFixture<DevolucionDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Muestra_los_datos_de_la_devolucion', async () => {
        const { fixture } = await montar();
        const t = texto(fixture);

        expect(t).toContain('Devolución #7');
        expect(t).toContain('OC-1234');
        expect(t).toContain('INT-0001');
        expect(t).toContain('Mercancía dañada');
        expect(t).toContain('Llegaron con la carcasa rota');
        expect(t).toContain('Usuario Ficticio');
    });

    it('Sin_permiso_no_ofrece_cambiar_el_estatus', async () => {
        const { fixture, cmp } = await montar(devolucionFixture(), false);

        expect(cmp.destinos).toEqual([]);
        expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="btn-guardar-estatus"]')).toBeNull();
    });

    it('Una_devolucion_resuelta_o_cancelada_no_ofrece_cambiar_el_estatus', async () => {
        const { cmp } = await montar(devolucionFixture({ estatus: 'Resuelta', resolucion: 'Reposicion' }));
        expect(cmp.destinos).toEqual([]);

        TestBed.resetTestingModule();
        const otra = await montar(devolucionFixture({ estatus: 'Cancelada' }));
        expect(otra.cmp.destinos).toEqual([]);
    });

    it('Los_destinos_siguen_las_transiciones_del_contrato', async () => {
        const abierta = await montar(devolucionFixture({ estatus: 'Abierta' }));
        expect(abierta.cmp.destinos).toEqual(['EnviadaProveedor', 'Cancelada']);

        TestBed.resetTestingModule();
        const enviada = await montar(devolucionFixture({ estatus: 'EnviadaProveedor' }));
        expect(enviada.cmp.destinos).toEqual(['Resuelta', 'Cancelada']);
    });

    it('Sin_elegir_un_estatus_no_envia', async () => {
        const { cmp } = await montar();

        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('estatus');
    });

    it('Resuelta_exige_resolucion', async () => {
        const { cmp } = await montar(devolucionFixture({ estatus: 'EnviadaProveedor' }));
        cmp.destino = 'Resuelta';

        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('resolución');
    });

    it('Envia_PUT_con_estatus_resolucion_y_comentario_y_cierra_con_la_devolucion_actualizada', async () => {
        const actualizada = devolucionFixture({ estatus: 'Resuelta', resolucion: 'NotaCredito' });
        const { cmp } = await montar(devolucionFixture({ estatus: 'EnviadaProveedor' }));
        servicio.cambiarEstatusDevolucion.and.returnValue(of(actualizada));
        cmp.destino = 'Resuelta';
        cmp.resolucion = 'NotaCredito';
        cmp.comentario = '  NC-55 aplicada ';

        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).toHaveBeenCalledOnceWith(7, {
            estatus: 'Resuelta',
            resolucion: 'NotaCredito',
            comentario: 'NC-55 aplicada'
        });
        expect(dialogRef.close).toHaveBeenCalledOnceWith({
            recargar: true,
            mensaje: 'Devolución #7 actualizada: Resuelta.',
            devolucion: actualizada
        });
    });

    it('Solo_manda_resolucion_cuando_el_destino_es_Resuelta', async () => {
        const { cmp } = await montar(devolucionFixture({ estatus: 'Abierta' }));
        servicio.cambiarEstatusDevolucion.and.returnValue(of(devolucionFixture({ estatus: 'EnviadaProveedor' })));
        cmp.destino = 'EnviadaProveedor';
        cmp.resolucion = 'Reposicion';

        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).toHaveBeenCalledOnceWith(7, {
            estatus: 'EnviadaProveedor',
            resolucion: null,
            comentario: null
        });
    });

    it('Un_comentario_de_mas_de_500_caracteres_no_se_envia', async () => {
        const { cmp } = await montar();
        cmp.destino = 'Cancelada';
        cmp.comentario = 'x'.repeat(501);

        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('500');
    });

    it('Un_400_se_muestra_y_el_dialogo_sigue_abierto', async () => {
        const { cmp } = await montar();
        servicio.cambiarEstatusDevolucion.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 400, error: { mensaje: 'La resolución es obligatoria.' } }))
        );
        cmp.destino = 'Cancelada';

        cmp.guardar();

        expect(cmp.errorMensaje).toBe('La resolución es obligatoria.');
        expect(cmp.enviando).toBeFalse();
        expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('Un_409_cierra_pidiendo_recargar_con_el_mensaje_del_API', async () => {
        const { cmp } = await montar();
        servicio.cambiarEstatusDevolucion.and.returnValue(
            throwError(
                () => new HttpErrorResponse({ status: 409, error: { mensaje: 'La devolución ya estaba cancelada.' } })
            )
        );
        cmp.destino = 'Cancelada';

        cmp.guardar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ recargar: true, mensaje: 'La devolución ya estaba cancelada.' });
    });

    it('Un_404_cierra_pidiendo_recargar_con_el_mensaje_del_API', async () => {
        const { cmp } = await montar();
        servicio.cambiarEstatusDevolucion.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'La devolución ya no existe.' } }))
        );
        cmp.destino = 'Cancelada';

        cmp.guardar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ recargar: true, mensaje: 'La devolución ya no existe.' });
    });

    it('El_doble_clic_envia_una_sola_vez', async () => {
        const { cmp } = await montar();
        servicio.cambiarEstatusDevolucion.and.returnValue(new Subject<Devolucion>());
        cmp.destino = 'Cancelada';

        cmp.guardar();
        cmp.guardar();

        expect(servicio.cambiarEstatusDevolucion).toHaveBeenCalledTimes(1);
    });
});
