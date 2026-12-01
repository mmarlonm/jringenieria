import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import {
    CatalogoProspectoDetalle,
    CatalogoProspectosCatalogos,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { CatalogoProspectoDetalleComponent } from './catalogo-prospecto-detalle.component';

const catalogos: CatalogoProspectosCatalogos = {
    origenes: ['Expo'], unidadesNegocio: ['Ingeniería'], medios: ['Llamada', 'Visita'], estatus: ['Activo', 'Convertido', 'Descartado'], diasEntreSeguimientos: 30
};

function detalle(cambios: Partial<CatalogoProspectoDetalle> = {}): CatalogoProspectoDetalle {
    return {
        id: 7, empresa: 'Industrias Norte', nombreContacto: 'Luis Pérez', puesto: 'Gerente', telefono: '7710000000', email: 'luis@norte.com',
        origen: 'Expo', fechaPrimerContacto: '2026-09-20T00:00:00', unidadNegocioInteres: 'Ingeniería', asesorUsuarioId: 3,
        asesorNombre: 'Ana Asesora', observaciones: 'Quiere cotizar una subestación', estatus: 'Activo',
        ultimoSeguimiento: '2026-10-01T00:00:00', proximoSeguimiento: '2026-10-31T00:00:00', alarmaVencida: true, diasParaSeguimiento: -5,
        totalSeguimientos: 2, fechaRegistro: '2026-09-20T09:00:00',
        seguimientos: [
            { id: 12, fechaSeguimiento: '2026-10-01T00:00:00', usuarioId: 3, usuarioNombre: 'Ana Asesora', medio: 'Visita', resultado: 'Visita a planta', acuerdos: 'Enviar propuesta', proximoSeguimiento: '2026-10-31T00:00:00', fechaRegistro: '2026-10-01T12:00:00' },
            { id: 11, fechaSeguimiento: '2026-09-21T00:00:00', usuarioId: 3, usuarioNombre: 'Ana Asesora', medio: 'Llamada', resultado: 'Primera llamada', acuerdos: null, proximoSeguimiento: '2026-10-21T00:00:00', fechaRegistro: '2026-09-21T12:00:00' }
        ],
        ...cambios
    };
}

describe('CatalogoProspectoDetalleComponent', () => {
    let fixture: ComponentFixture<CatalogoProspectoDetalleComponent>;
    let servicio: jasmine.SpyObj<CatalogoProspectosService>;
    let dialog: jasmine.SpyObj<MatDialog>;
    let router: Router;

    function montar(p: CatalogoProspectoDetalle | null = detalle(), id = '7'): void {
        servicio = jasmine.createSpyObj<CatalogoProspectosService>('CatalogoProspectosService', ['catalogos', 'obtener', 'descartar', 'reactivar']);
        servicio.catalogos.and.returnValue(of(catalogos));
        servicio.obtener.and.returnValue(p ? of(p) : throwError(() => ({ status: 404 })));
        dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        TestBed.configureTestingModule({
            imports: [CatalogoProspectoDetalleComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                provideRouter([]),
                { provide: CatalogoProspectosService, useValue: servicio },
                { provide: MatDialog, useValue: dialog },
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } }
            ]
        });
        router = TestBed.inject(Router);
        spyOn(router, 'navigate');
        fixture = TestBed.createComponent(CatalogoProspectoDetalleComponent);
        fixture.detectChanges();
    }

    const html = () => fixture.nativeElement as HTMLElement;
    const q = (id: string) => html().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const todos = (id: string) => Array.from(html().querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];

    it('Un_activo_vencido_muestra_la_alarma_roja_y_todas_las_acciones', () => {
        montar();

        expect(q('titulo-prospecto')!.textContent).toContain('Industrias Norte');
        expect(q('estatus')!.textContent).toContain('Activo');
        const alarma = q('texto-alarma')!.textContent!;
        expect(alarma).toContain('Seguimiento pendiente');
        expect(alarma).toContain('31/10/2026');
        expect(alarma).toContain('Vencido hace 5 días');
        expect(q('banner-alarma')!.className).toContain('red');
        ['boton-seguimiento', 'boton-convertir', 'boton-editar', 'boton-descartar'].forEach((b) => expect(q(b)).withContext(b).not.toBeNull());
        expect(q('boton-reactivar')).toBeNull();
    });

    it('Un_activo_al_corriente_muestra_el_proximo_seguimiento_en_verde', () => {
        montar(detalle({ alarmaVencida: false, diasParaSeguimiento: 20 }));
        expect(q('texto-alarma')!.textContent).toContain('Próximo seguimiento');
        expect(q('texto-alarma')!.textContent).toContain('En 20 días');
        expect(q('banner-alarma')!.className).toContain('emerald');
    });

    it('El_historial_muestra_cada_contacto_con_medio_usuario_acuerdos_y_proximo', () => {
        montar();
        const items = todos('seguimiento');
        expect(items.length).toBe(2);
        expect(items[0].textContent).toContain('01/10/2026');
        expect(items[0].textContent).toContain('Visita');
        expect(items[0].textContent).toContain('Ana Asesora');
        expect(items[0].textContent).toContain('Visita a planta');
        expect(items[0].textContent).toContain('Enviar propuesta');
        expect(items[0].textContent).toContain('31/10/2026');
        expect(items[1].textContent).toContain('Primera llamada');
        expect(items[1].textContent).not.toContain('Acuerdos');
    });

    it('El_historial_no_ofrece_editar_ni_borrar_contactos', () => {
        montar();
        const historial = q('historial')!;
        expect(historial.querySelectorAll('button').length).toBe(0);
    });

    it('Sin_contactos_lo_dice', () => {
        montar(detalle({ seguimientos: [], totalSeguimientos: 0, ultimoSeguimiento: null }));
        expect(q('historial-vacio')).not.toBeNull();
        expect(q('historial')).toBeNull();
    });

    it('Un_convertido_enlaza_al_lead_y_ya_no_ofrece_registrar_convertir_ni_editar', () => {
        montar(detalle({ estatus: 'Convertido', leadId: 12, fechaConversion: '2026-11-05T10:00:00', alarmaVencida: false, diasParaSeguimiento: -40 }));

        expect(q('banner-convertido')!.textContent).toContain('#12');
        expect(q('banner-alarma')).toBeNull();
        ['boton-seguimiento', 'boton-convertir', 'boton-editar', 'boton-descartar', 'boton-reactivar'].forEach((b) => expect(q(b)).withContext(b).toBeNull());
        expect(todos('seguimiento').length).toBe(2); // el historial sigue a la vista
    });

    it('Un_descartado_muestra_el_motivo_y_solo_permite_reactivar_o_editar', () => {
        montar(detalle({ estatus: 'Descartado', motivoDescarte: 'Sin presupuesto', alarmaVencida: false }));

        expect(q('banner-descartado')!.textContent).toContain('Sin presupuesto');
        expect(q('boton-reactivar')).not.toBeNull();
        expect(q('boton-editar')).not.toBeNull();
        expect(q('boton-seguimiento')).toBeNull();
        expect(q('boton-convertir')).toBeNull();
        expect(q('boton-descartar')).toBeNull();
    });

    it('Si_no_existe_dice_que_no_se_encontro', () => {
        montar(null);
        expect(q('error-detalle')!.textContent).toContain('No se encontró el prospecto');
    });

    it('Registrar_seguimiento_abre_el_dialogo_y_muestra_el_resultado', () => {
        montar();
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
        const actualizado = detalle({ alarmaVencida: false, diasParaSeguimiento: 30, totalSeguimientos: 3, proximoSeguimiento: '2026-12-31T00:00:00' });
        dialog.open.and.returnValue({ afterClosed: () => of(actualizado) } as any);

        q('boton-seguimiento')!.click();
        fixture.detectChanges();

        expect(dialog.open).toHaveBeenCalledWith(jasmine.anything(), jasmine.objectContaining({ data: jasmine.objectContaining({ prospecto: jasmine.objectContaining({ id: 7 }), catalogos }) }));
        expect(q('texto-alarma')!.textContent).toContain('Próximo seguimiento');
        expect(q('banner-alarma')!.className).toContain('emerald');
    });

    it('Convertir_abre_el_dialogo_y_recarga_la_ficha', () => {
        montar();
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
        dialog.open.and.returnValue({ afterClosed: () => of({ leadId: 12, yaExistia: false, mensaje: 'ok' }) } as any);
        servicio.obtener.calls.reset();
        servicio.obtener.and.returnValue(of(detalle({ estatus: 'Convertido', leadId: 12, fechaConversion: '2026-11-05T10:00:00' })));

        q('boton-convertir')!.click();
        fixture.detectChanges();

        expect(servicio.obtener).toHaveBeenCalledWith(7);
        expect(q('banner-convertido')).not.toBeNull();
    });

    it('Cancelar_un_dialogo_no_cambia_nada', () => {
        montar();
        dialog.open.and.returnValue({ afterClosed: () => of(undefined) } as any);
        servicio.obtener.calls.reset();
        q('boton-convertir')!.click();
        q('boton-seguimiento')!.click();
        expect(servicio.obtener).not.toHaveBeenCalled();
        expect(q('banner-alarma')).not.toBeNull();
    });

    it('Descartar_pide_motivo_y_manda_el_texto_recortado', async () => {
        montar();
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true, value: '  Sin presupuesto  ' } as any);
        servicio.descartar.and.returnValue(of(detalle({ estatus: 'Descartado', motivoDescarte: 'Sin presupuesto', alarmaVencida: false })));

        await fixture.componentInstance.descartar();
        fixture.detectChanges();

        expect(servicio.descartar).toHaveBeenCalledWith(7, 'Sin presupuesto');
        expect(q('banner-descartado')).not.toBeNull();
    });

    it('Descartar_cancelado_no_llama_al_API', async () => {
        montar();
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);
        await fixture.componentInstance.descartar();
        expect(servicio.descartar).not.toHaveBeenCalled();
    });

    it('Reactivar_confirma_y_vuelve_a_activo', async () => {
        montar(detalle({ estatus: 'Descartado', motivoDescarte: 'x', alarmaVencida: false }));
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
        servicio.reactivar.and.returnValue(of(detalle()));

        await fixture.componentInstance.reactivar();
        fixture.detectChanges();

        expect(servicio.reactivar).toHaveBeenCalledWith(7);
        expect(q('boton-seguimiento')).not.toBeNull();
        expect(q('banner-descartado')).toBeNull();
    });
});
