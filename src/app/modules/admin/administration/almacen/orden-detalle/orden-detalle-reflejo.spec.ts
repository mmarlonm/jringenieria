import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle, RecepcionDetalle } from '../almacen.types';
import { MotivoDialogData, MotivoDialogResult } from '../motivo-dialog/motivo-dialog.component';
import { OrdenDetalleComponent } from './orden-detalle.component';

function conRecepcion(parcial: Partial<RecepcionDetalle>, permisos: Partial<OrdenDetalle['permisos']> = {}): OrdenDetalle {
    const base = ordenDetalleFixture();
    return ordenDetalleFixture({
        recepciones: [{ ...base.recepciones[0], ...parcial }],
        permisos: { ...base.permisos, reflejo: true, ...permisos }
    });
}

describe('OrdenDetalleComponent · marca de reflejo en CONTPAQi (G2)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(orden: OrdenDetalle): Promise<ComponentFixture<OrdenDetalleComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'obtenerOrden',
            'marcarReflejado',
            'desmarcarReflejado'
        ]);
        servicio.obtenerOrden.and.returnValue(of(orden));

        await TestBed.configureTestingModule({
            imports: [OrdenDetalleComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        paramMap: of(convertToParamMap({ idSolicitud: '1234' })),
                        snapshot: { paramMap: convertToParamMap({ idSolicitud: '1234' }) }
                    }
                },
                { provide: AlmacenService, useValue: servicio }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(OrdenDetalleComponent);
        fixture.detectChanges();
        return fixture;
    }

    function el(fixture: ComponentFixture<OrdenDetalleComponent>, testid: string): HTMLButtonElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testid}"]`);
    }

    function texto(fixture: ComponentFixture<OrdenDetalleComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function espiarDialogo(
        fixture: ComponentFixture<OrdenDetalleComponent>,
        resultado: MotivoDialogResult | undefined
    ): jasmine.Spy {
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, MotivoDialogResult | undefined>);
    }

    it('Marcar_reflejada_se_ofrece_solo_con_permiso_en_recepcion_vigente_sin_reflejar', async () => {
        const casos: Array<[string, OrdenDetalle, boolean]> = [
            ['con todo', conRecepcion({ reflejadoContpaq: false }), true],
            ['sin permiso', conRecepcion({ reflejadoContpaq: false }, { reflejo: false }), false],
            ['anulada', conRecepcion({ reflejadoContpaq: false, anulada: true }), false],
            ['ya reflejada', conRecepcion({ reflejadoContpaq: true, folioContpaq: 'COM-1' }), false]
        ];

        for (const [nombre, orden, esperado] of casos) {
            TestBed.resetTestingModule();
            const fixture = await montar(orden);
            expect(!!el(fixture, 'btn-marcar-reflejada-recepcion')).withContext(nombre).toBe(esperado);
        }
    });

    it('Desmarcar_se_ofrece_solo_con_permiso_en_recepcion_vigente_ya_reflejada', async () => {
        const casos: Array<[string, OrdenDetalle, boolean]> = [
            ['con todo', conRecepcion({ reflejadoContpaq: true, folioContpaq: 'COM-1' }), true],
            ['sin permiso', conRecepcion({ reflejadoContpaq: true }, { reflejo: false }), false],
            ['anulada', conRecepcion({ reflejadoContpaq: true, anulada: true }), false],
            ['sin reflejar', conRecepcion({ reflejadoContpaq: false }), false]
        ];

        for (const [nombre, orden, esperado] of casos) {
            TestBed.resetTestingModule();
            const fixture = await montar(orden);
            expect(!!el(fixture, 'btn-desmarcar-reflejada')).withContext(nombre).toBe(esperado);
        }
    });

    it('Los_botones_de_reflejo_miden_al_menos_48px', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));

        expect(el(fixture, 'btn-marcar-reflejada-recepcion')!.className).toContain('min-h-[48px]');
    });

    it('Marcar_pide_el_folio_opcional_de_maximo_50_llama_al_API_y_reemplaza_la_recepcion', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));
        const reflejada: RecepcionDetalle = {
            ...fixture.componentInstance.orden!.recepciones[0],
            reflejadoContpaq: true,
            folioContpaq: 'COM-12345',
            fechaReflejadoUtc: '2026-12-02T15:30:00Z'
        };
        servicio.marcarReflejado.and.returnValue(of(reflejada));
        const abrir = espiarDialogo(fixture, { confirmado: true, texto: '  COM-12345  ' });

        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();
        fixture.detectChanges();

        const config = abrir.calls.mostRecent().args[1] as { data: MotivoDialogData };
        expect(config.data.requerido).toBeFalse();
        expect(config.data.maxCaracteres).toBe(50);
        expect(config.data.etiqueta).toContain('Folio de CONTPAQi');
        expect(servicio.marcarReflejado).toHaveBeenCalledOnceWith(55, 'COM-12345');
        expect(fixture.componentInstance.orden!.recepciones[0].reflejadoContpaq).toBeTrue();
        expect(el(fixture, 'btn-marcar-reflejada-recepcion')).toBeNull();
        expect(el(fixture, 'btn-desmarcar-reflejada')).not.toBeNull();
        expect(texto(fixture)).toContain('Reflejada · COM-12345');
        expect(texto(fixture)).toContain('Recepción #55 marcada como reflejada en CONTPAQi.');
    });

    it('Marcar_sin_folio_manda_null', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));
        servicio.marcarReflejado.and.returnValue(of({ ...fixture.componentInstance.orden!.recepciones[0], reflejadoContpaq: true }));
        espiarDialogo(fixture, { confirmado: true, texto: '   ' });

        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();

        expect(servicio.marcarReflejado).toHaveBeenCalledOnceWith(55, null);
    });

    it('Cancelar_el_dialogo_no_llama_al_API', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));
        espiarDialogo(fixture, undefined);

        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();

        expect(servicio.marcarReflejado).not.toHaveBeenCalled();
    });

    it('Desmarcar_pide_confirmacion_sin_campo_de_texto_y_deja_la_recepcion_sin_reflejar', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: true, folioContpaq: 'COM-1' }));
        servicio.desmarcarReflejado.and.returnValue(
            of({ ...fixture.componentInstance.orden!.recepciones[0], reflejadoContpaq: false, folioContpaq: null, fechaReflejadoUtc: null })
        );
        const abrir = espiarDialogo(fixture, { confirmado: true, texto: '' });

        el(fixture, 'btn-desmarcar-reflejada')!.click();
        fixture.detectChanges();

        const config = abrir.calls.mostRecent().args[1] as { data: MotivoDialogData };
        expect(config.data.mostrarCampoTexto).toBeFalse();
        expect(servicio.desmarcarReflejado).toHaveBeenCalledOnceWith(55);
        expect(fixture.componentInstance.orden!.recepciones[0].reflejadoContpaq).toBeFalse();
        expect(el(fixture, 'btn-marcar-reflejada-recepcion')).not.toBeNull();
        expect(texto(fixture)).toContain('Recepción #55 desmarcada: ya no figura como reflejada en CONTPAQi.');
    });

    it('Desmarcar_cancelado_no_llama_al_API', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: true }));
        espiarDialogo(fixture, undefined);

        el(fixture, 'btn-desmarcar-reflejada')!.click();

        expect(servicio.desmarcarReflejado).not.toHaveBeenCalled();
    });

    it('Un_409_muestra_el_mensaje_y_recarga_la_orden', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));
        servicio.marcarReflejado.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'La recepción ya está anulada.' } }))
        );
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.obtenerOrden.calls.reset();

        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();
        fixture.detectChanges();

        expect(texto(fixture)).toContain('La recepción ya está anulada.');
        expect(servicio.obtenerOrden).toHaveBeenCalledTimes(1);
    });

    it('Con_la_llamada_en_curso_un_segundo_clic_no_duplica_la_peticion', async () => {
        const fixture = await montar(conRecepcion({ reflejadoContpaq: false }));
        servicio.marcarReflejado.and.returnValue(new Subject<RecepcionDetalle>());
        espiarDialogo(fixture, { confirmado: true, texto: '' });

        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();
        fixture.detectChanges();
        el(fixture, 'btn-marcar-reflejada-recepcion')!.click();

        expect(servicio.marcarReflejado).toHaveBeenCalledTimes(1);
    });
});
