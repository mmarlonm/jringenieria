import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { AlertasAlmacen, AlmacenPermisos, OrdenResumen } from '../almacen.types';
import { ImportarOcDialogComponent } from '../importar-oc-dialog/importar-oc-dialog.component';
import { OrdenesListaComponent } from './ordenes-lista.component';

const ALERTAS: AlertasAlmacen = {
    vencidas: 0,
    sinFechaCompromiso: 0,
    excesosPorAutorizar: 0,
    sinFactura: 0,
    pendientesReflejar: 0,
    devolucionesAbiertas: 0,
    recibidoSinFacturar: 0,
    facturadoSinRecibir: 0,
    facturasPorRevisar: 0
};

const PERMISOS: AlmacenPermisos = {
    registrar: true,
    autorizar: false,
    compromisos: true,
    devoluciones: true,
    reflejo: false,
    alertas: false,
    catalogo: false,
    facturasRegistrar: false,
    facturasRevisar: false,
    importar: true
};

function orden(parcial: Partial<OrdenResumen> = {}): OrdenResumen {
    return {
        idSolicitud: 1,
        folioOC: 'OC-1',
        proveedor: 'Proveedor Ficticio SA',
        sucursal: 'Puebla',
        razonSocial: null,
        moneda: 'MXN',
        proyectoCliente: null,
        fechaEmisionOc: '2026-12-10',
        estatusEntrega: null,
        partidasCopiadas: false,
        partidasTotal: 0,
        partidasPendientes: 0,
        fechaCompromisoMasProxima: null,
        partidasSinCompromiso: 0,
        excesosPorAutorizar: 0,
        sinFactura: false,
        tieneRecepcionHeredada: false,
        facturasPorRevisar: 0,
        origenContpaq: false,
        empresaContpaq: null,
        ...parcial
    };
}

describe('OrdenesListaComponent · importar OC de CONTPAQi', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(
        permisos: AlmacenPermisos | HttpErrorResponse = PERMISOS,
        items: OrdenResumen[] = []
    ): Promise<ComponentFixture<OrdenesListaComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'listarOrdenes',
            'sucursalesAlmacen',
            'obtenerAlertas',
            'misPermisos'
        ]);
        servicio.listarOrdenes.and.returnValue(of({ total: items.length, pagina: 1, tam: 25, items }));
        servicio.sucursalesAlmacen.and.returnValue(of([]));
        servicio.obtenerAlertas.and.returnValue(of(ALERTAS));
        servicio.misPermisos.and.returnValue(permisos instanceof HttpErrorResponse ? throwError(() => permisos) : of(permisos));

        await TestBed.configureTestingModule({
            imports: [OrdenesListaComponent, NoopAnimationsModule],
            providers: [provideRouter([]), { provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(OrdenesListaComponent);
        fixture.detectChanges();
        return fixture;
    }

    /** El diálogo que usa el componente es el de su propio inyector (los módulos de Material que importa lo reprovén). */
    function espiarDialogo(fixture: ComponentFixture<OrdenesListaComponent>, resultado: Observable<boolean | undefined>): jasmine.Spy {
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => resultado
        } as never);
    }

    function boton(fixture: ComponentFixture<OrdenesListaComponent>): HTMLButtonElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="btn-importar-contpaqi"]');
    }

    function marcas(fixture: ComponentFixture<OrdenesListaComponent>, contenedor = 'tbody tr'): HTMLElement[] {
        return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`${contenedor} [data-testid="origen-contpaq"]`));
    }

    it('Con_el_permiso_de_importar_muestra_el_boton_Importar_de_CONTPAQi', async () => {
        const fixture = await montar();

        expect(servicio.misPermisos).toHaveBeenCalledTimes(1);
        expect(boton(fixture)).not.toBeNull();
        expect(boton(fixture)!.textContent).toContain('Importar de CONTPAQi');
    });

    it('Sin_el_permiso_de_importar_no_hay_boton', async () => {
        const fixture = await montar({ ...PERMISOS, importar: false });

        expect(boton(fixture)).toBeNull();
    });

    it('Si_no_se_pueden_leer_los_permisos_no_hay_boton_y_la_lista_sigue_cargando', async () => {
        const fixture = await montar(new HttpErrorResponse({ status: 500 }), [orden()]);

        expect(boton(fixture)).toBeNull();
        expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(1);
    });

    it('Al_pulsar_el_boton_abre_el_dialogo_de_importacion', async () => {
        const fixture = await montar();
        const abrir = espiarDialogo(fixture, of(false));

        boton(fixture)!.click();

        expect(abrir).toHaveBeenCalledTimes(1);
        expect(abrir.calls.mostRecent().args[0]).toBe(ImportarOcDialogComponent);
    });

    it('Si_el_dialogo_trajo_ordenes_nuevas_recarga_la_lista_y_las_alertas', async () => {
        const fixture = await montar();
        espiarDialogo(fixture, of(true));
        servicio.listarOrdenes.calls.reset();
        servicio.obtenerAlertas.calls.reset();

        boton(fixture)!.click();

        expect(servicio.listarOrdenes).toHaveBeenCalledTimes(1);
        expect(servicio.obtenerAlertas).toHaveBeenCalledTimes(1);
    });

    it('Si_el_dialogo_no_trajo_nada_no_recarga', async () => {
        const fixture = await montar();
        espiarDialogo(fixture, of(false));
        servicio.listarOrdenes.calls.reset();

        boton(fixture)!.click();

        expect(servicio.listarOrdenes).not.toHaveBeenCalled();
    });

    it('Si_se_cierra_el_dialogo_sin_resultado_tampoco_recarga', async () => {
        const fixture = await montar();
        espiarDialogo(fixture, of(undefined));
        servicio.listarOrdenes.calls.reset();

        boton(fixture)!.click();

        expect(servicio.listarOrdenes).not.toHaveBeenCalled();
    });

    it('Una_OC_importada_lleva_la_marca_CONTPAQi_con_su_empresa_y_una_normal_no', async () => {
        const fixture = await montar(PERMISOS, [
            orden({ idSolicitud: 1, folioOC: 'OC-1' }),
            orden({ idSolicitud: 2, folioOC: 'JIEQRO 11', origenContpaq: true, empresaContpaq: 'Moral' })
        ]);

        const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('tbody tr'));
        expect(filas[0].querySelector('[data-testid="origen-contpaq"]')).toBeNull();
        const marca = filas[1].querySelector<HTMLElement>('[data-testid="origen-contpaq"]')!;
        expect(marca.textContent).toContain('CONTPAQi');
        expect(marca.getAttribute('title')).toBe('Se importó de CONTPAQi (persona moral)');
    });

    it('La_marca_tambien_sale_en_la_tarjeta_del_celular', async () => {
        const fixture = await montar(PERMISOS, [orden({ origenContpaq: true, empresaContpaq: 'Fisica' })]);

        expect(marcas(fixture, 'tbody tr').length).toBe(1);
        expect(marcas(fixture, 'article').length).toBe(1);
    });
});
