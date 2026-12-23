import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Subject, of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { ImportacionOcResultado } from '../almacen.types';
import { ImportarOcDialogComponent } from './importar-oc-dialog.component';

const RESULTADO: ImportacionOcResultado = { nuevas: 3, yaExistian: 1, sinSucursal: 2, depuradas: 0, errores: [] };

describe('ImportarOcDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<ImportarOcDialogComponent, boolean>>;

    async function montar(): Promise<ComponentFixture<ImportarOcDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['importarOcContpaqi']);
        servicio.importarOcContpaqi.and.returnValue(of(RESULTADO));
        dialogRef = jasmine.createSpyObj<MatDialogRef<ImportarOcDialogComponent, boolean>>('MatDialogRef', ['close']);

        await TestBed.configureTestingModule({
            imports: [ImportarOcDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(ImportarOcDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function porId(fixture: ComponentFixture<ImportarOcDialogComponent>, id: string): HTMLElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`);
    }

    function texto(fixture: ComponentFixture<ImportarOcDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Propone_traer_los_ultimos_90_dias', async () => {
        const fixture = await montar();

        expect(fixture.componentInstance.dias).toBe(90);
    });

    it('Importar_manda_los_dias_elegidos_y_muestra_nuevas_ya_existian_y_sin_sucursal', async () => {
        const fixture = await montar();

        fixture.componentInstance.dias = 30;
        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(servicio.importarOcContpaqi).toHaveBeenCalledOnceWith(30);
        expect(porId(fixture, 'res-nuevas')!.textContent!.trim()).toBe('3');
        expect(porId(fixture, 'res-existian')!.textContent!.trim()).toBe('1');
        expect(porId(fixture, 'res-sin-sucursal')!.textContent!.trim()).toBe('2');
    });

    it('Si_hay_ordenes_sin_sucursal_avisa_que_hay_que_asignarla', async () => {
        const fixture = await montar();

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'aviso-sin-sucursal')).not.toBeNull();
    });

    it('Si_no_hay_ordenes_sin_sucursal_no_muestra_el_aviso', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(of({ ...RESULTADO, sinSucursal: 0 }));

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'aviso-sin-sucursal')).toBeNull();
    });

    it('Lista_las_ordenes_que_no_se_pudieron_importar_con_su_motivo', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(
            of({ ...RESULTADO, errores: ['Una OC del concepto 3009 (Moral) no trae folio y no se importó.'] })
        );

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'errores-importacion')!.textContent).toContain('no trae folio');
    });

    it('Si_se_quitaron_copias_duplicadas_lo_dice_con_el_numero', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(of({ ...RESULTADO, depuradas: 2 }));

        fixture.componentInstance.importar();
        fixture.detectChanges();

        const aviso = porId(fixture, 'aviso-depuradas');
        expect(aviso).not.toBeNull();
        expect(aviso!.textContent).toContain('2');
        expect(aviso!.textContent).toContain('Compras ya');
    });

    it('Si_no_se_quito_ninguna_copia_no_muestra_ese_aviso', async () => {
        const fixture = await montar();

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'aviso-depuradas')).toBeNull();
    });

    it('Con_un_API_que_no_manda_depuradas_no_muestra_el_aviso_ni_falla', async () => {
        const fixture = await montar();
        const { depuradas, ...sinCampo } = RESULTADO;
        servicio.importarOcContpaqi.and.returnValue(of(sinCampo as ImportacionOcResultado));

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'aviso-depuradas')).toBeNull();
    });

    it('Cerrar_avisa_que_hay_que_recargar_la_lista_si_solo_se_quitaron_duplicadas', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(of({ ...RESULTADO, nuevas: 0, depuradas: 1 }));

        fixture.componentInstance.importar();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
    });

    it('Cerrar_no_pide_recargar_si_no_cambio_nada', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(of({ ...RESULTADO, nuevas: 0, depuradas: 0 }));

        fixture.componentInstance.importar();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(false);
    });

    for (const invalido of [0, -3, 366, 12.5, null]) {
        it(`Los_dias_${invalido}_no_se_aceptan_y_no_se_llama_al_servicio`, async () => {
            const fixture = await montar();

            fixture.componentInstance.dias = invalido;
            fixture.componentInstance.importar();
            fixture.detectChanges();

            expect(servicio.importarOcContpaqi).not.toHaveBeenCalled();
            expect(porId(fixture, 'error-dias')!.textContent).toContain('1 y 365');
        });
    }

    it('Los_limites_1_y_365_si_se_aceptan', async () => {
        const fixture = await montar();

        fixture.componentInstance.dias = 1;
        fixture.componentInstance.importar();
        fixture.componentInstance.dias = 365;
        fixture.componentInstance.importar();

        expect(servicio.importarOcContpaqi.calls.allArgs()).toEqual([[1], [365]]);
    });

    it('Mientras_importa_no_deja_importar_otra_vez_y_deshabilita_el_boton', async () => {
        const fixture = await montar();
        const enCurso = new Subject<ImportacionOcResultado>();
        servicio.importarOcContpaqi.and.returnValue(enCurso);

        fixture.componentInstance.importar();
        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(servicio.importarOcContpaqi).toHaveBeenCalledTimes(1);
        expect((porId(fixture, 'btn-importar') as HTMLButtonElement).disabled).toBeTrue();

        enCurso.next(RESULTADO);
        enCurso.complete();
        fixture.detectChanges();
        expect(fixture.componentInstance.importando).toBeFalse();
    });

    it('Si_CONTPAQi_no_responde_muestra_el_mensaje_del_API_y_deja_reintentar', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 503,
                        error: { mensaje: 'No se pudo consultar CONTPAQi (Moral). Intenta de nuevo en unos minutos.' }
                    })
            )
        );

        fixture.componentInstance.importar();
        fixture.detectChanges();

        expect(porId(fixture, 'error-importacion')!.textContent).toContain('No se pudo consultar CONTPAQi (Moral)');
        expect(fixture.componentInstance.importando).toBeFalse();
        expect(fixture.componentInstance.resultado).toBeNull();

        servicio.importarOcContpaqi.and.returnValue(of(RESULTADO));
        fixture.componentInstance.importar();
        fixture.detectChanges();
        expect(porId(fixture, 'error-importacion')).toBeNull();
        expect(fixture.componentInstance.resultado).toEqual(RESULTADO);
    });

    it('Cerrar_sin_haber_importado_no_pide_recargar_la_lista', async () => {
        const fixture = await montar();

        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(false);
    });

    it('Cerrar_despues_de_traer_ordenes_nuevas_pide_recargar_la_lista', async () => {
        const fixture = await montar();

        fixture.componentInstance.importar();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
    });

    it('Cerrar_cuando_no_habia_ordenes_nuevas_no_pide_recargar_la_lista', async () => {
        const fixture = await montar();
        servicio.importarOcContpaqi.and.returnValue(of({ ...RESULTADO, nuevas: 0 }));

        fixture.componentInstance.importar();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(false);
    });
});
