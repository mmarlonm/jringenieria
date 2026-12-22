import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AlmacenService } from '../../almacen.service';
import { EquivalenciaCodigo, FiltroEquivalencias, PaginaAlmacen } from '../../almacen.types';
import { EquivalenciasDialogComponent, EquivalenciasDialogData } from './equivalencias-dialog.component';

function eq(id: number, rfc = 'AAA010101AAA', proveedor = `P-${id}`, jr = `JR-${id}`): EquivalenciaCodigo {
    return { idEquivalencia: id, rfcEmisor: rfc, codigoProveedor: proveedor, codigoJr: jr, actualizadaEnUtc: '2026-12-23T03:30:00Z' };
}

function pagina(items: EquivalenciaCodigo[], total = items.length, pag = 1, tam = 25): PaginaAlmacen<EquivalenciaCodigo> {
    return { total, pagina: pag, tam, items };
}

describe('EquivalenciasDialogComponent (G4)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<EquivalenciasDialogComponent, void>>;

    async function montar(
        puedeBorrar: boolean,
        lista: Observable<PaginaAlmacen<EquivalenciaCodigo>> = of(pagina([eq(1), eq(2)])),
        movil = false
    ): Promise<ComponentFixture<EquivalenciasDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['listarEquivalencias', 'borrarEquivalencia']);
        servicio.listarEquivalencias.and.returnValue(lista);
        servicio.borrarEquivalencia.and.returnValue(of(undefined));
        dialogRef = jasmine.createSpyObj<MatDialogRef<EquivalenciasDialogComponent, void>>('MatDialogRef', ['close']);
        const data: EquivalenciasDialogData = { puedeBorrar };

        await TestBed.configureTestingModule({
            imports: [EquivalenciasDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data },
                ...(movil
                    ? [{ provide: BreakpointObserver, useValue: { observe: () => of({ matches: true, breakpoints: {} }) } }]
                    : [])
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(EquivalenciasDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function todos(fixture: ComponentFixture<EquivalenciasDialogComponent>, id: string): HTMLElement[] {
        return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
    }

    function texto(fixture: ComponentFixture<EquivalenciasDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function ultimoFiltro(): FiltroEquivalencias {
        return servicio.listarEquivalencias.calls.mostRecent().args[0] as FiltroEquivalencias;
    }

    function escribir(fixture: ComponentFixture<EquivalenciasDialogComponent>, id: string, valor: string): void {
        const input = todos(fixture, id)[0] as HTMLInputElement;
        input.value = valor;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
    }

    it('Al_abrir_pide_la_primera_pagina_sin_filtros_y_muestra_las_equivalencias', async () => {
        const fixture = await montar(false);

        expect(servicio.listarEquivalencias).toHaveBeenCalledTimes(1);
        const filtro = ultimoFiltro();
        expect(filtro.pagina).toBe(1);
        expect(filtro.tam).toBe(25);
        expect(filtro.rfcEmisor).toBeUndefined();
        expect(filtro.texto).toBeUndefined();
        const filas = todos(fixture, 'fila-equivalencia');
        expect(filas.length).toBe(2);
        expect(filas[0].textContent).toContain('AAA010101AAA');
        expect(filas[0].textContent).toContain('P-1');
        expect(filas[0].textContent).toContain('JR-1');
    });

    it('Sin_equivalencias_muestra_el_estado_vacio', async () => {
        const fixture = await montar(true, of(pagina([])));

        expect(todos(fixture, 'fila-equivalencia').length).toBe(0);
        expect(todos(fixture, 'equivalencias-vacio').length).toBe(1);
    });

    it('Buscar_manda_el_RFC_en_mayusculas_y_el_texto_recortados_desde_la_pagina_1', async () => {
        const fixture = await montar(false, of(pagina([eq(1)], 80, 2, 25)));
        fixture.componentInstance.pagina = 3;

        escribir(fixture, 'filtro-rfc-equivalencias', '  aaa010101aaa ');
        escribir(fixture, 'filtro-texto-equivalencias', '  tornillo  ');
        todos(fixture, 'btn-buscar-equivalencias')[0].click();

        const filtro = ultimoFiltro();
        expect(filtro.rfcEmisor).toBe('AAA010101AAA');
        expect(filtro.texto).toBe('tornillo');
        expect(filtro.pagina).toBe(1);
    });

    it('Buscar_con_campos_en_blanco_no_manda_filtros', async () => {
        const fixture = await montar(false);

        escribir(fixture, 'filtro-rfc-equivalencias', '   ');
        escribir(fixture, 'filtro-texto-equivalencias', '');
        todos(fixture, 'btn-buscar-equivalencias')[0].click();

        expect(ultimoFiltro().rfcEmisor).toBeUndefined();
        expect(ultimoFiltro().texto).toBeUndefined();
    });

    it('Limpiar_borra_los_filtros_y_vuelve_a_pedir_la_primera_pagina', async () => {
        const fixture = await montar(false);
        escribir(fixture, 'filtro-rfc-equivalencias', 'bbb010101bbb');
        escribir(fixture, 'filtro-texto-equivalencias', 'tuerca');
        todos(fixture, 'btn-buscar-equivalencias')[0].click();

        todos(fixture, 'btn-limpiar-equivalencias')[0].click();
        fixture.detectChanges();
        await fixture.whenStable();

        expect(ultimoFiltro().rfcEmisor).toBeUndefined();
        expect(ultimoFiltro().texto).toBeUndefined();
        expect(ultimoFiltro().pagina).toBe(1);
        expect((todos(fixture, 'filtro-rfc-equivalencias')[0] as HTMLInputElement).value).toBe('');
        expect((todos(fixture, 'filtro-texto-equivalencias')[0] as HTMLInputElement).value).toBe('');
    });

    it('Al_cambiar_de_pagina_pide_esa_pagina_con_el_tamano_elegido', async () => {
        const fixture = await montar(false, of(pagina([eq(1)], 120)));

        fixture.componentInstance.alCambiarPagina({ pageIndex: 1, pageSize: 50, length: 120, previousPageIndex: 0 });

        expect(ultimoFiltro().pagina).toBe(2);
        expect(ultimoFiltro().tam).toBe(50);
    });

    it('Si_falla_la_carga_muestra_el_mensaje_y_no_deja_filas', async () => {
        const fixture = await montar(
            false,
            throwError(() => new HttpErrorResponse({ status: 500, error: { mensaje: 'Servicio caído.' } }))
        );

        expect(todos(fixture, 'error-equivalencias')[0].textContent).toContain('Servicio caído.');
        expect(todos(fixture, 'fila-equivalencia').length).toBe(0);
        expect(todos(fixture, 'equivalencias-vacio').length).toBe(0);
    });

    it('Sin_permiso_para_registrar_facturas_no_hay_boton_de_borrar', async () => {
        const fixture = await montar(false);

        expect(todos(fixture, 'btn-borrar-equivalencia').length).toBe(0);
    });

    it('Sin_permiso_pedir_o_confirmar_el_borrado_no_hace_nada_aunque_se_invoque_directo', async () => {
        const fixture = await montar(false);
        const dialogo = fixture.componentInstance;

        dialogo.pedirBorrado(eq(1));
        dialogo.confirmarBorrado(eq(1));

        expect(dialogo.confirmandoId).toBeNull();
        expect(dialogo.borrandoId).toBeNull();
        expect(servicio.borrarEquivalencia).not.toHaveBeenCalled();
    });

    it('Borrar_pide_confirmacion_y_no_llama_al_API_todavia', async () => {
        const fixture = await montar(true);

        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();

        expect(servicio.borrarEquivalencia).not.toHaveBeenCalled();
        const confirmaciones = todos(fixture, 'confirmar-borrado-equivalencia');
        expect(confirmaciones.length).toBe(1);
        expect(confirmaciones[0].closest('[data-testid="fila-equivalencia"]')?.textContent).toContain('P-1');
    });

    it('Cancelar_la_confirmacion_deja_la_equivalencia', async () => {
        const fixture = await montar(true);
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();

        todos(fixture, 'btn-cancelar-borrado')[0].click();
        fixture.detectChanges();

        expect(servicio.borrarEquivalencia).not.toHaveBeenCalled();
        expect(todos(fixture, 'confirmar-borrado-equivalencia').length).toBe(0);
        expect(todos(fixture, 'fila-equivalencia').length).toBe(2);
    });

    it('Confirmar_borra_recarga_la_lista_y_avisa', async () => {
        const fixture = await montar(true);
        todos(fixture, 'btn-borrar-equivalencia')[1].click();
        fixture.detectChanges();
        servicio.listarEquivalencias.calls.reset();
        servicio.listarEquivalencias.and.returnValue(of(pagina([eq(1)])));

        todos(fixture, 'btn-confirmar-borrado')[0].click();
        fixture.detectChanges();

        expect(servicio.borrarEquivalencia).toHaveBeenCalledOnceWith(2);
        expect(servicio.listarEquivalencias).toHaveBeenCalledTimes(1);
        expect(todos(fixture, 'fila-equivalencia').length).toBe(1);
        expect(todos(fixture, 'aviso-equivalencia-borrada')[0].textContent).toContain('Equivalencia borrada');
        expect(todos(fixture, 'confirmar-borrado-equivalencia').length).toBe(0);
    });

    it('Un_doble_clic_en_confirmar_borra_una_sola_vez', async () => {
        const fixture = await montar(true);
        const respuesta = new Subject<void>();
        servicio.borrarEquivalencia.and.returnValue(respuesta);
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();

        const boton = todos(fixture, 'btn-confirmar-borrado')[0] as HTMLButtonElement;
        fixture.componentInstance.confirmarBorrado(fixture.componentInstance.items[0]);
        fixture.componentInstance.confirmarBorrado(fixture.componentInstance.items[0]);
        fixture.detectChanges();

        expect(servicio.borrarEquivalencia).toHaveBeenCalledTimes(1);
        expect(boton.disabled).toBeTrue();
    });

    it('Al_borrar_la_ultima_fila_de_una_pagina_posterior_regresa_a_la_pagina_anterior', async () => {
        const fixture = await montar(true, of(pagina([eq(9)], 26, 2, 25)));
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();
        servicio.listarEquivalencias.calls.reset();
        servicio.listarEquivalencias.and.returnValue(of(pagina([eq(1)], 25, 1, 25)));

        todos(fixture, 'btn-confirmar-borrado')[0].click();

        expect(ultimoFiltro().pagina).toBe(1);
    });

    it('Si_falla_el_borrado_muestra_el_mensaje_y_conserva_la_fila', async () => {
        const fixture = await montar(true);
        servicio.borrarEquivalencia.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 403, error: { mensaje: 'Sin permiso para borrar.' } }))
        );
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();
        servicio.listarEquivalencias.calls.reset();

        todos(fixture, 'btn-confirmar-borrado')[0].click();
        fixture.detectChanges();

        expect(todos(fixture, 'error-borrar-equivalencia')[0].textContent).toContain('Sin permiso para borrar.');
        expect(todos(fixture, 'fila-equivalencia').length).toBe(2);
        expect(servicio.listarEquivalencias).not.toHaveBeenCalled();
        expect((todos(fixture, 'btn-confirmar-borrado')[0] as HTMLButtonElement).disabled).toBeFalse();
    });

    it('Si_la_equivalencia_ya_no_existe_404_recarga_la_lista', async () => {
        const fixture = await montar(true);
        servicio.borrarEquivalencia.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'La equivalencia ya no existe.' } }))
        );
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();
        servicio.listarEquivalencias.calls.reset();
        servicio.listarEquivalencias.and.returnValue(of(pagina([eq(2)])));

        todos(fixture, 'btn-confirmar-borrado')[0].click();
        fixture.detectChanges();

        expect(servicio.listarEquivalencias).toHaveBeenCalledTimes(1);
        expect(todos(fixture, 'fila-equivalencia').length).toBe(1);
        expect(todos(fixture, 'error-borrar-equivalencia')[0].textContent).toContain('La equivalencia ya no existe.');
    });

    it('Los_botones_miden_48_px_y_el_contenido_usa_dialogo_alto', async () => {
        const fixture = await montar(true);
        todos(fixture, 'btn-borrar-equivalencia')[0].click();
        fixture.detectChanges();

        for (const id of [
            'btn-buscar-equivalencias',
            'btn-limpiar-equivalencias',
            'btn-cerrar-equivalencias',
            'btn-borrar-equivalencia',
            'btn-confirmar-borrado',
            'btn-cancelar-borrado'
        ]) {
            expect(todos(fixture, id)[0].className).withContext(id).toContain('min-h-[48px]');
        }
        expect((fixture.nativeElement as HTMLElement).querySelector('mat-dialog-content')?.classList).toContain('dialogo-alto');
    });

    it('La_fecha_de_actualizacion_se_muestra_en_hora_de_Mexico', async () => {
        const fixture = await montar(false);

        expect(texto(fixture)).toContain('22/12/2026 21:30');
    });

    it('En_celular_se_dibujan_tarjetas_con_el_mismo_contenido_y_botones_de_48_px', async () => {
        const fixture = await montar(true, of(pagina([eq(1), eq(2)])), true);

        expect(todos(fixture, 'vista-tarjetas').length).toBe(1);
        const filas = todos(fixture, 'fila-equivalencia');
        expect(filas.length).toBe(2);
        expect(filas[1].textContent).toContain('JR-2');
        expect(filas[1].textContent).toContain('22/12/2026 21:30');
        const borrar = todos(fixture, 'btn-borrar-equivalencia');
        expect(borrar.length).toBe(2);
        expect(borrar[0].className).toContain('min-h-[48px]');
    });

    it('Cerrar_cierra_el_dialogo', async () => {
        const fixture = await montar(false);

        todos(fixture, 'btn-cerrar-equivalencias')[0].click();

        expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });
});
