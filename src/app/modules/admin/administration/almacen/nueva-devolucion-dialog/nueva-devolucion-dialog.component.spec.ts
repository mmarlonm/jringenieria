import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { devolucionFixture, ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { Devolucion, OrdenDetalle } from '../almacen.types';
import {
    NuevaDevolucionDialogComponent,
    NuevaDevolucionDialogData,
    NuevaDevolucionDialogResult
} from './nueva-devolucion-dialog.component';

/** Recepción 55 con una línea dañada (101, partida 11) y otra incompleta (102, partida 12). */
function ordenConLineasProblema(): OrdenDetalle {
    const base = ordenDetalleFixture();
    const rec = base.recepciones[0];
    return {
        ...base,
        recepciones: [
            {
                ...rec,
                partidas: [
                    { ...rec.partidas[0], estadoFisico: 'Danado', observaciones: 'Carcasa rota' },
                    { ...rec.partidas[1], estadoFisico: 'Incompleto', observaciones: 'Falta una tapa' }
                ]
            }
        ]
    };
}

describe('NuevaDevolucionDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<NuevaDevolucionDialogComponent, NuevaDevolucionDialogResult>>;

    async function montar(
        data: NuevaDevolucionDialogData = { orden: ordenDetalleFixture() }
    ): Promise<{ fixture: ComponentFixture<NuevaDevolucionDialogComponent>; cmp: NuevaDevolucionDialogComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['registrarDevolucion']);
        dialogRef = jasmine.createSpyObj<MatDialogRef<NuevaDevolucionDialogComponent, NuevaDevolucionDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        await TestBed.configureTestingModule({
            imports: [NuevaDevolucionDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(NuevaDevolucionDialogComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function llenar(cmp: NuevaDevolucionDialogComponent, cambios: Partial<NuevaDevolucionDialogComponent> = {}): void {
        Object.assign(cmp, { idOcPartida: 11, cantidad: 2, motivo: 'Danado', descripcion: 'Llegaron con la carcasa rota' }, cambios);
    }

    it('Solo_ofrece_partidas_con_cantidad_neta_mayor_a_cero', async () => {
        const base = ordenDetalleFixture();
        const orden: OrdenDetalle = {
            ...base,
            partidas: [base.partidas[0], { ...base.partidas[1], cantidadRecibida: 0, cantidadNeta: 0 }]
        };
        const { cmp } = await montar({ orden });

        expect(cmp.partidasDisponibles.map((p) => p.idOcPartida)).toEqual([11]);
    });

    it('Solo_ofrece_lineas_aceptadas_de_recepciones_no_anuladas_de_la_partida', async () => {
        const base = ordenConLineasProblema();
        const rec = base.recepciones[0];
        const orden: OrdenDetalle = {
            ...base,
            recepciones: [
                rec,
                {
                    ...rec,
                    idRecepcion: 56,
                    anulada: true,
                    partidas: [{ ...rec.partidas[0], idRecepcionPartida: 201 }]
                },
                {
                    ...rec,
                    idRecepcion: 57,
                    partidas: [
                        { ...rec.partidas[0], idRecepcionPartida: 301, estatus: 'PendienteAutorizacion', esExceso: true },
                        { ...rec.partidas[0], idRecepcionPartida: 302, estatus: 'Rechazada', esExceso: true }
                    ]
                }
            ]
        };
        const { cmp } = await montar({ orden });
        cmp.idOcPartida = 11;

        expect(cmp.lineasDisponibles.map((l) => l.linea.idRecepcionPartida)).toEqual([101]);
    });

    it('Al_abrir_desde_una_linea_danada_sugiere_la_partida_la_cantidad_y_el_motivo', async () => {
        const { cmp } = await montar({ orden: ordenConLineasProblema(), idRecepcionPartida: 101 });

        expect(cmp.idOcPartida).toBe(11);
        expect(cmp.idRecepcionPartida).toBe(101);
        expect(cmp.cantidad).toBe(6);
        expect(cmp.motivo).toBe('Danado');
        expect(cmp.descripcion).toBe('Carcasa rota');
    });

    it('Al_abrir_desde_una_linea_incompleta_sugiere_el_motivo_Otro_y_no_pasa_de_la_neta', async () => {
        const base = ordenConLineasProblema();
        const orden: OrdenDetalle = {
            ...base,
            partidas: [base.partidas[0], { ...base.partidas[1], cantidadNeta: 1 }]
        };
        const { cmp } = await montar({ orden, idRecepcionPartida: 102 });

        expect(cmp.idOcPartida).toBe(12);
        expect(cmp.motivo).toBe('Otro');
        expect(cmp.cantidad).toBe(1);
        expect(cmp.descripcion).toBe('Falta una tapa');
    });

    it('No_envia_una_cantidad_mayor_a_la_neta_de_la_partida', async () => {
        const { cmp } = await montar();
        llenar(cmp, { cantidad: 7 });

        cmp.registrar();

        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('no puede superar');
        expect(cmp.errorMensaje).toContain('6');
    });

    it('No_envia_cantidad_cero_negativa_vacia_ni_con_mas_de_cuatro_decimales', async () => {
        const { cmp } = await montar();

        for (const invalida of [0, -1, null, '', '1.23456']) {
            llenar(cmp, { cantidad: invalida as number });
            cmp.registrar();
            expect(cmp.errorMensaje).withContext(`cantidad ${String(invalida)}`).not.toBeNull();
        }
        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
    });

    it('No_envia_una_descripcion_de_menos_de_5_caracteres', async () => {
        const { cmp } = await montar();
        llenar(cmp, { descripcion: '  roto ' });

        cmp.registrar();

        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('al menos 5');
    });

    it('No_envia_una_cantidad_mayor_al_tope_de_999999999', async () => {
        const { cmp } = await montar();
        llenar(cmp, { cantidad: '1000000000' });

        cmp.registrar();

        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('999,999,999');
    });

    it('No_envia_una_descripcion_de_mas_de_1000_caracteres', async () => {
        const { cmp } = await montar();
        llenar(cmp, { descripcion: 'a'.repeat(1001) });

        cmp.registrar();

        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('1000');
    });

    it('Una_descripcion_de_exactamente_1000_caracteres_si_se_envia', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(of(devolucionFixture()));
        llenar(cmp, { descripcion: 'a'.repeat(1000) });

        cmp.registrar();

        expect(servicio.registrarDevolucion).toHaveBeenCalledTimes(1);
    });

    it('No_envia_sin_elegir_partida', async () => {
        const { cmp } = await montar();
        llenar(cmp, { idOcPartida: null });

        cmp.registrar();

        expect(servicio.registrarDevolucion).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toContain('partida');
    });

    it('Envia_el_cuerpo_del_contrato_y_cierra_pidiendo_recargar', async () => {
        const nueva = devolucionFixture({ idDevolucion: 9 });
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(of(nueva));
        llenar(cmp, { cantidad: '2', descripcion: '  Llegaron con la carcasa rota  ', idRecepcionPartida: 101 });

        cmp.registrar();

        expect(servicio.registrarDevolucion).toHaveBeenCalledOnceWith({
            idSolicitud: 1234,
            idOcPartida: 11,
            idRecepcionPartida: 101,
            cantidad: 2,
            motivo: 'Danado',
            descripcion: 'Llegaron con la carcasa rota'
        });
        expect(dialogRef.close).toHaveBeenCalledOnceWith({
            recargar: true,
            mensaje: 'Devolución #9 registrada.',
            devolucion: nueva
        });
    });

    it('Sin_linea_elegida_manda_idRecepcionPartida_null', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(of(devolucionFixture({ idRecepcionPartida: null })));
        llenar(cmp);

        cmp.registrar();

        expect(servicio.registrarDevolucion.calls.mostRecent().args[0].idRecepcionPartida).toBeNull();
    });

    it('Un_400_se_muestra_y_el_dialogo_sigue_abierto_para_corregir', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 400, error: { mensaje: 'La cantidad supera la neta.' } }))
        );
        llenar(cmp);

        cmp.registrar();

        expect(cmp.errorMensaje).toBe('La cantidad supera la neta.');
        expect(cmp.enviando).toBeFalse();
        expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('Un_409_cierra_pidiendo_recargar_con_el_mensaje_del_API', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(
            throwError(
                () => new HttpErrorResponse({ status: 409, error: { mensaje: 'La OC tiene una recepción heredada.' } })
            )
        );
        llenar(cmp);

        cmp.registrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ recargar: true, mensaje: 'La OC tiene una recepción heredada.' });
    });

    it('Un_404_cierra_pidiendo_recargar_con_el_mensaje_del_API', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'La orden de compra ya no existe.' } }))
        );
        llenar(cmp);

        cmp.registrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith({ recargar: true, mensaje: 'La orden de compra ya no existe.' });
    });

    it('Un_422_se_muestra_y_el_dialogo_sigue_abierto', async () => {
        const { cmp } = await montar();
        servicio.registrarDevolucion.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 422, error: { mensaje: 'La devolución no es válida.' } }))
        );
        llenar(cmp);

        cmp.registrar();

        expect(cmp.errorMensaje).toBe('La devolución no es válida.');
        expect(cmp.enviando).toBeFalse();
        expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('El_doble_clic_envia_una_sola_devolucion', async () => {
        const { cmp } = await montar();
        const respuesta = new Subject<Devolucion>();
        servicio.registrarDevolucion.and.returnValue(respuesta);
        llenar(cmp);

        cmp.registrar();
        cmp.registrar();

        expect(servicio.registrarDevolucion).toHaveBeenCalledTimes(1);
        expect(cmp.enviando).toBeTrue();
    });
});
