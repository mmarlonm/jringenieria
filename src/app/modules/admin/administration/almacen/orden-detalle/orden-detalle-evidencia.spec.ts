import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle, RecepcionDetalle } from '../almacen.types';
import {
    EvidenciaDialogComponent,
    EvidenciaDialogData,
    EvidenciaDialogResult
} from '../evidencia-dialog/evidencia-dialog.component';
import { OrdenDetalleComponent } from './orden-detalle.component';

function conRecepcion(parcial: Partial<RecepcionDetalle>, permisos: Partial<OrdenDetalle['permisos']> = {}): OrdenDetalle {
    const base = ordenDetalleFixture();
    return ordenDetalleFixture({
        recepciones: [{ ...base.recepciones[0], ...parcial }],
        permisos: { ...base.permisos, ...permisos }
    });
}

describe('OrdenDetalleComponent · evidencia de la recepción (G3)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(orden: OrdenDetalle): Promise<ComponentFixture<OrdenDetalleComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['obtenerOrden']);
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

    function boton(fixture: ComponentFixture<OrdenDetalleComponent>): HTMLButtonElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector('[data-testid="btn-evidencia-recepcion"]');
    }

    function espiarDialogo(
        fixture: ComponentFixture<OrdenDetalleComponent>,
        resultado: EvidenciaDialogResult | undefined = undefined
    ): jasmine.Spy {
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, EvidenciaDialogResult | undefined>);
    }

    it('Toda_recepcion_ofrece_ver_la_evidencia_aunque_no_se_tenga_ningun_otro_permiso', async () => {
        const sinPermisos = { registrar: false, autorizar: false, reflejo: false, devoluciones: false, compromisos: false };
        const fixture = await montar(conRecepcion({}, sinPermisos));

        expect(boton(fixture)).not.toBeNull();
        expect(boton(fixture)!.className).toContain('min-h-[48px]');
    });

    it('Tambien_se_puede_ver_la_evidencia_de_una_recepcion_anulada', async () => {
        const fixture = await montar(conRecepcion({ anulada: true }));

        expect(boton(fixture)).not.toBeNull();
    });

    it('Con_permiso_de_registrar_abre_el_dialogo_con_los_controles_de_subir_y_eliminar', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55 }, { registrar: true }));
        const abrir = espiarDialogo(fixture);

        boton(fixture)!.click();

        expect(abrir).toHaveBeenCalledTimes(1);
        const [componente, config] = abrir.calls.mostRecent().args;
        expect(componente).toBe(EvidenciaDialogComponent);
        const data = config.data as EvidenciaDialogData;
        expect(data).toEqual({ idRecepcion: 55, folioOC: 'OC-1234', puedeGestionar: true });
    });

    it('Sin_permiso_de_registrar_el_dialogo_es_solo_de_consulta', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55 }, { registrar: false }));
        const abrir = espiarDialogo(fixture);

        boton(fixture)!.click();

        expect((abrir.calls.mostRecent().args[1].data as EvidenciaDialogData).puedeGestionar).toBeFalse();
    });

    it('En_una_recepcion_anulada_el_dialogo_es_solo_de_consulta_aunque_se_tenga_permiso', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55, anulada: true }, { registrar: true }));
        const abrir = espiarDialogo(fixture);

        boton(fixture)!.click();

        expect((abrir.calls.mostRecent().args[1].data as EvidenciaDialogData).puedeGestionar).toBeFalse();
    });

    it('Al_cerrar_el_dialogo_actualiza_el_contador_de_archivos_de_esa_recepcion', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55, archivosCount: 1 }, { registrar: true }));
        espiarDialogo(fixture, { total: 3 });

        boton(fixture)!.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.orden!.recepciones[0].archivosCount).toBe(3);
        expect((boton(fixture)!.textContent ?? '').replace(/\s+/g, ' ')).toContain('Evidencia (3)');
    });

    it('Si_el_dialogo_pide_recargar_la_orden_se_vuelve_a_consultar_y_manda_lo_que_trae_el_API', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55, archivosCount: 1 }, { registrar: true }));
        espiarDialogo(fixture, { total: 2, recargarOrden: true });
        expect(servicio.obtenerOrden).toHaveBeenCalledTimes(1);
        // La orden recargada trae otro conteo (alguien más subió o borró): ese es el que manda, no el del diálogo.
        servicio.obtenerOrden.and.returnValue(of(conRecepcion({ idRecepcion: 55, archivosCount: 5 }, { registrar: true })));

        boton(fixture)!.click();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledTimes(2);
        expect(fixture.componentInstance.orden!.recepciones[0].archivosCount).toBe(5);
        expect(fixture.componentInstance.avisoTipo).toBe('alerta');
        expect(fixture.componentInstance.avisoMensaje).toContain('cambió');
    });

    it('Si_el_dialogo_se_cierra_sin_total_el_contador_no_cambia', async () => {
        const fixture = await montar(conRecepcion({ idRecepcion: 55, archivosCount: 1 }, { registrar: true }));
        espiarDialogo(fixture, undefined);

        boton(fixture)!.click();

        expect(fixture.componentInstance.orden!.recepciones[0].archivosCount).toBe(1);
    });
});
