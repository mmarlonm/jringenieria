import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import {
    CatalogoProspecto,
    CatalogoProspectosCatalogos,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { CatalogoProspectosListComponent } from './catalogo-prospectos-list.component';

const catalogos: CatalogoProspectosCatalogos = {
    origenes: ['Expo', 'WhatsApp'], unidadesNegocio: ['Ingeniería', 'Servicios'], medios: ['Llamada'],
    estatus: ['Activo', 'Convertido', 'Descartado'], diasEntreSeguimientos: 30
};

function prospecto(cambios: Partial<CatalogoProspecto> = {}): CatalogoProspecto {
    return {
        id: 1, empresa: 'Industrias Norte', nombreContacto: 'Luis Pérez', puesto: 'Gerente', origen: 'Expo',
        fechaPrimerContacto: '2026-10-01T00:00:00', unidadNegocioInteres: 'Ingeniería', asesorUsuarioId: 3, asesorNombre: 'Ana Asesora',
        estatus: 'Activo', ultimoSeguimiento: null, proximoSeguimiento: '2026-10-31T00:00:00', alarmaVencida: true,
        diasParaSeguimiento: -5, totalSeguimientos: 0, fechaRegistro: '2026-10-01T10:00:00', ...cambios
    };
}

describe('CatalogoProspectosListComponent', () => {
    let fixture: ComponentFixture<CatalogoProspectosListComponent>;
    let servicio: jasmine.SpyObj<CatalogoProspectosService>;
    let router: jasmine.SpyObj<Router>;
    let dialog: jasmine.SpyObj<MatDialog>;

    function montar(items: CatalogoProspecto[] = [prospecto(), prospecto({ id: 2, empresa: 'Al corriente SA', alarmaVencida: false, diasParaSeguimiento: 20, totalSeguimientos: 2 })]): void {
        servicio = jasmine.createSpyObj<CatalogoProspectosService>('CatalogoProspectosService', ['catalogos', 'listar', 'resumen']);
        servicio.catalogos.and.returnValue(of(catalogos));
        servicio.listar.and.returnValue(of({ items, total: items.length, page: 1, size: 25 }));
        servicio.resumen.and.returnValue(of({ activos: 2, vencidos: 1, proximosSieteDias: 0, convertidos: 4, descartados: 1 }));
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);
        dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        const usuarios = jasmine.createSpyObj<UsersService>('UsersService', ['getUsers']);
        usuarios.getUsers.and.returnValue(of([{ usuarioId: 3, nombreUsuario: 'Ana Asesora' }] as any));

        TestBed.configureTestingModule({
            imports: [CatalogoProspectosListComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: CatalogoProspectosService, useValue: servicio },
                { provide: UsersService, useValue: usuarios },
                { provide: Router, useValue: router },
                { provide: MatDialog, useValue: dialog }
            ]
        });
        fixture = TestBed.createComponent(CatalogoProspectosListComponent);
        fixture.detectChanges();
    }

    const html = () => fixture.nativeElement as HTMLElement;
    const q = (id: string) => html().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const todos = (id: string) => Array.from(html().querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];

    it('Carga_activos_por_defecto_y_muestra_cada_prospecto_con_su_semaforo', () => {
        montar();

        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ estatus: 'Activo', page: 1, size: 25, soloVencidos: false }));
        const filas = todos('fila-prospecto');
        expect(filas.length).toBe(2);
        expect(filas[0].textContent).toContain('Industrias Norte');
        expect(filas[0].textContent).toContain('Sin contactos');
        const etiquetas = todos('etiqueta-alarma').map((e) => e.textContent!.trim());
        expect(etiquetas).toEqual(['Vencido hace 5 días', 'En 20 días']);
        expect(todos('etiqueta-alarma')[0].className).toContain('red');
    });

    it('El_resumen_muestra_los_conteos_y_resalta_las_alarmas_vencidas', () => {
        montar();

        expect(q('tarjeta-activos')!.textContent).toContain('2');
        expect(q('tarjeta-vencidos')!.textContent).toContain('1');
        expect(q('tarjeta-vencidos')!.className).toContain('red');
        expect(q('tarjeta-convertidos')!.textContent).toContain('4');
    });

    it('Pulsar_Alarmas_vencidas_filtra_la_lista_a_los_vencidos', () => {
        montar();
        servicio.listar.calls.reset();

        q('tarjeta-vencidos')!.click();

        expect(servicio.listar).toHaveBeenCalledTimes(1);
        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ estatus: 'Activo', soloVencidos: true, page: 1 }));
    });

    it('Pulsar_Convertidos_cambia_el_estatus_y_apaga_solo_vencidos', () => {
        montar();
        q('tarjeta-vencidos')!.click();
        servicio.listar.calls.reset();

        q('tarjeta-convertidos')!.click();

        expect(servicio.listar).toHaveBeenCalledTimes(1);
        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ estatus: 'Convertido', soloVencidos: false }));
    });

    it('Abrir_una_fila_navega_a_la_ficha_del_prospecto', () => {
        montar();
        todos('fila-prospecto')[1].click();
        expect(router.navigate).toHaveBeenCalledWith(['/crm/catalogo-prospectos', 2]);
    });

    it('La_busqueda_espera_un_momento_y_regresa_a_la_pagina_1', fakeAsync(() => {
        montar();
        fixture.componentInstance.page = 3;
        servicio.listar.calls.reset();

        fixture.componentInstance.texto.setValue('norte');
        tick(100);
        expect(servicio.listar).not.toHaveBeenCalled();
        tick(250);
        expect(servicio.listar).toHaveBeenCalledTimes(1);
        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ texto: 'norte', page: 1 }));
        discardPeriodicTasks();
    }));

    it('La_pestana_de_filtros_cuenta_solo_los_que_se_apartan_de_los_de_fabrica', () => {
        montar();
        const c = fixture.componentInstance;
        expect(c.filtrosActivos).toBe(0);

        c.estatus.setValue('Convertido');
        c.soloVencidos.setValue(true);
        c.origen.setValue('Expo');
        expect(c.filtrosActivos).toBe(3);

        c.limpiarFiltros();
        expect(c.filtrosActivos).toBe(0);
        expect(c.estatus.value).toBe('Activo');
    });

    it('El_panel_por_expo_cuenta_cada_expo_y_al_pulsarla_filtra_sus_prospectos', () => {
        montar([prospecto({ nombreExpo: 'Expo Eléctrica 2026' })]);
        servicio.resumen.and.returnValue(of({ activos: 2, vencidos: 1, proximosSieteDias: 0, convertidos: 4, descartados: 1,
            porExpo: [{ nombreExpo: 'Expo Eléctrica 2026', total: 5, convertidos: 2 }, { nombreExpo: 'Expo Pack', total: 1, convertidos: 0 }] }));
        const c = fixture.componentInstance;
        c.cargar();
        fixture.detectChanges();

        expect(todos('fila-prospecto')[0].textContent).toContain('Expo Eléctrica 2026');
        const chips = todos('chip-expo');
        expect(chips.length).toBe(2);
        expect(chips[0].textContent).toContain('5');
        expect(chips[0].textContent).toContain('2 leads');

        chips[1].click();
        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ origen: 'Expo', nombreExpo: 'Expo Pack', estatus: '', page: 1 }));
        expect(c.filtrosActivos).toBe(3); // estatus, origen y expo

        // cambiar de origen suelta la expo
        c.origen.setValue('WhatsApp');
        expect(c.nombreExpo.value).toBe('');
        expect(servicio.listar).toHaveBeenCalledWith(jasmine.objectContaining({ origen: 'WhatsApp', nombreExpo: '' }));
    });

    it('Sin_resultados_muestra_el_mensaje_de_lista_vacia', () => {
        montar([]);
        expect(q('lista-vacia')).not.toBeNull();
        expect(q('tabla-prospectos')).toBeNull();
    });

    it('Si_el_API_falla_lo_dice_en_vez_de_dejar_la_pantalla_en_blanco', () => {
        montar();
        servicio.listar.and.returnValue(throwError(() => ({ error: { mensaje: 'Sin permiso' } })));
        fixture.componentInstance.cargar();
        fixture.detectChanges();
        expect(q('error-lista')!.textContent).toContain('Sin permiso');
    });

    it('Nuevo_prospecto_abre_el_formulario_y_al_guardar_va_a_su_ficha', () => {
        montar();
        spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
        dialog.open.and.returnValue({ afterClosed: () => of({ id: 9, proximoSeguimiento: '2026-12-31T00:00:00' }) } as any);

        q('boton-nuevo')!.click();

        expect(dialog.open).toHaveBeenCalledWith(jasmine.anything(), jasmine.objectContaining({ data: { catalogos } }));
        expect(router.navigate).toHaveBeenCalledWith(['/crm/catalogo-prospectos', 9]);
    });

    it('Si_se_cancela_el_formulario_no_navega', () => {
        montar();
        dialog.open.and.returnValue({ afterClosed: () => of(undefined) } as any);
        q('boton-nuevo')!.click();
        expect(router.navigate).not.toHaveBeenCalled();
    });
});
