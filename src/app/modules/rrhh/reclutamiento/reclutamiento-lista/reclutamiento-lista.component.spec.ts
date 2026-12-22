import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, map, of, throwError } from 'rxjs';
import { PrioridadSemaforoComponent } from '../prioridad-semaforo/prioridad-semaforo.component';
import { ReclutamientoService } from '../reclutamiento.service';
import { RequisicionDetalle, RequisicionResumen } from '../reclutamiento.types';
import { ReclutamientoListaComponent } from './reclutamiento-lista.component';

function vacante(parcial: Partial<RequisicionResumen>): RequisicionResumen {
    return {
        requisicionId: 1,
        folio: 'REQ-2026-0001',
        areaOSolicitante: 'Operaciones',
        puesto: 'Técnico',
        tipo: 'Sustitucion',
        fechaSolicitud: '2026-10-01',
        estatus: 'Publicada',
        prioridad: 'Media',
        diasEnProceso: 20,
        numeroPlazas: 1,
        plazasCubiertas: 0,
        razonSocial: 'JR',
        validacionRrhh: true,
        aprobacionAdminGeneral: true,
        aprobacionDireccion: true,
        totalCandidatos: 0,
        ...parcial
    };
}

describe('ReclutamientoListaComponent: semáforo de prioridades', () => {
    let fixture: ComponentFixture<ReclutamientoListaComponent>;
    let componente: ReclutamientoListaComponent;
    let servicio: jasmine.SpyObj<ReclutamientoService>;
    let movil$: BehaviorSubject<boolean>;

    const LISTA = [
        vacante({ requisicionId: 11, folio: 'REQ-11', puesto: 'Soldador', prioridad: 'Alta' }),
        vacante({ requisicionId: 12, folio: 'REQ-12', puesto: 'Eléctrico', prioridad: 'Baja' }),
        vacante({ requisicionId: 13, folio: 'REQ-13', puesto: 'Chofer', prioridad: 'Alta', estatus: 'Cancelada' })
    ];

    beforeEach(async () => {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', ['listarRequisiciones', 'cambiarPrioridad']);
        servicio.listarRequisiciones.and.returnValue(of(LISTA));
        servicio.cambiarPrioridad.and.returnValue(of({} as RequisicionDetalle));
        movil$ = new BehaviorSubject<boolean>(false);

        await TestBed.configureTestingModule({
            imports: [ReclutamientoListaComponent, MatIconTestingModule, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: ReclutamientoService, useValue: servicio },
                { provide: BreakpointObserver, useValue: { observe: () => movil$.pipe(map((matches) => ({ matches, breakpoints: {} }))) } }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(ReclutamientoListaComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    });

    function semaforos(): PrioridadSemaforoComponent[] {
        return fixture.debugElement.queryAll(By.directive(PrioridadSemaforoComponent)).map((d) => d.componentInstance);
    }

    it('la tabla tiene la columna Prioridad y un semáforo por vacante', () => {
        const el = fixture.nativeElement as HTMLElement;
        const encabezados = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent!.trim());
        expect(encabezados).toContain('Prioridad');
        expect(semaforos().length).toBe(3);
    });

    it('cada semáforo recibe la prioridad y el estatus de su vacante', () => {
        const s = semaforos();
        expect(s.map((x) => x.prioridad)).toEqual(['Alta', 'Baja', 'Alta']);
        expect(s.map((x) => x.estatus)).toEqual(['Publicada', 'Publicada', 'Cancelada']);
    });

    it('explica el orden de atención con una leyenda', () => {
        const leyenda = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="leyenda-prioridad"]')!;
        expect(leyenda.textContent).toContain('Alta');
        expect(leyenda.textContent).toContain('Media');
        expect(leyenda.textContent).toContain('Baja');
        expect(leyenda.textContent!.toLowerCase()).toContain('más antigua');
    });

    it('al cambiar la prioridad desde el semáforo la guarda y recarga la lista en su nuevo orden', () => {
        semaforos()[1].cambiar.emit('Alta');

        expect(servicio.cambiarPrioridad).toHaveBeenCalledOnceWith(12, 'Alta');
        expect(servicio.listarRequisiciones).toHaveBeenCalledTimes(2);
    });

    it('si el API rechaza el cambio avisa con su mensaje y no recarga', () => {
        const aviso = spyOn(window, 'alert');
        servicio.cambiarPrioridad.and.returnValue(
            throwError(() => ({ error: { mensaje: 'No se puede cambiar la prioridad de una vacante cubierta o cancelada.' } }))
        );

        componente.cambiarPrioridad(LISTA[0], 'Baja');

        expect(aviso).toHaveBeenCalledOnceWith('No se puede cambiar la prioridad de una vacante cubierta o cancelada.');
        expect(servicio.listarRequisiciones).toHaveBeenCalledTimes(1);
    });

    it('si el API falla sin mensaje muestra uno genérico', () => {
        const aviso = spyOn(window, 'alert');
        servicio.cambiarPrioridad.and.returnValue(throwError(() => ({ status: 500 })));

        componente.cambiarPrioridad(LISTA[0], 'Baja');

        expect(aviso).toHaveBeenCalledOnceWith('No se pudo cambiar la prioridad de la vacante.');
    });
});

describe('ReclutamientoListaComponent: en celular', () => {
    let fixture: ComponentFixture<ReclutamientoListaComponent>;
    let servicio: jasmine.SpyObj<ReclutamientoService>;
    let movil$: BehaviorSubject<boolean>;

    const LISTA = [
        vacante({ requisicionId: 11, folio: 'REQ-11', puesto: 'Soldador', prioridad: 'Alta', areaOSolicitante: 'Operaciones', sucursalNombre: 'Culiacán', tipo: 'Sustitucion', numeroPlazas: 2, plazasCubiertas: 1, diasEnProceso: 33, totalCandidatos: 4, aprobacionAdminGeneral: true, aprobacionDireccion: false, validacionRrhh: false }),
        vacante({ requisicionId: 12, folio: 'REQ-12', puesto: 'Eléctrico', prioridad: 'Baja', estatus: 'Cancelada' })
    ];

    beforeEach(async () => {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', ['listarRequisiciones', 'cambiarPrioridad']);
        servicio.listarRequisiciones.and.returnValue(of(LISTA));
        servicio.cambiarPrioridad.and.returnValue(of({} as RequisicionDetalle));
        movil$ = new BehaviorSubject<boolean>(true);

        await TestBed.configureTestingModule({
            imports: [ReclutamientoListaComponent, MatIconTestingModule, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: ReclutamientoService, useValue: servicio },
                { provide: BreakpointObserver, useValue: { observe: () => movil$.pipe(map((matches) => ({ matches, breakpoints: {} }))) } }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(ReclutamientoListaComponent);
        fixture.detectChanges();
    });

    const el = () => fixture.nativeElement as HTMLElement;
    const tarjetas = () => Array.from(el().querySelectorAll('app-tarjeta-fila')) as HTMLElement[];
    const texto = (n: Element) => n.textContent!.replace(/\s+/g, ' ').trim();
    const datos = (t: Element) => Array.from(t.querySelectorAll('app-tarjeta-dato')).map((d) => [texto(d.children[0]), texto(d.children[1])]);
    const dato = (t: Element, etiqueta: string) =>
        Array.from(t.querySelectorAll('app-tarjeta-dato')).find((d) => texto(d.children[0]) === etiqueta)!;

    it('muestra una tarjeta por vacante y ya no la tabla', () => {
        expect(tarjetas().length).toBe(2);
        expect(el().querySelector('table')).toBeNull();
    });

    it('cada tarjeta lleva puesto, estatus, folio y tipo', () => {
        const t = tarjetas()[0];
        expect(texto(t.querySelector('[data-testid="tarjeta-titulo"]')!)).toBe('Soldador');
        expect(texto(t.querySelector('[data-testid="tarjeta-insignia"]')!)).toBe('Publicada');
        expect(texto(t.querySelector('[data-testid="tarjeta-subtitulo"]')!)).toBe('REQ-11 • Sustitucion');
    });

    it('cada tarjeta lleva los datos de la tabla: área, plazas, días, candidatos y aprobaciones', () => {
        const d = datos(tarjetas()[0]);
        expect(d).toContain(['Área / Sucursal', 'Operaciones · Culiacán']);
        expect(d).toContain(['Plazas', '1 / 2']);
        expect(d).toContain(['Días en proceso', '33 d']);
        expect(d).toContain(['Candidatos', '4']);
        expect(texto(dato(tarjetas()[0], 'Aprobaciones').children[1].querySelector('div')!)).toBe('AGDIRRH');
        expect(dato(tarjetas()[0], 'Prioridad')).toBeDefined();
    });

    it('el área y las aprobaciones ocupan todo el ancho de la tarjeta; plazas va en media columna', () => {
        const t = tarjetas()[0];
        expect(dato(t, 'Área / Sucursal').classList).toContain('col-span-2');
        expect(dato(t, 'Aprobaciones').classList).toContain('col-span-2');
        expect(dato(t, 'Plazas').classList).not.toContain('col-span-2');
    });

    it('una vacante sin sucursal lo dice en lugar de dejar el área a medias', () => {
        expect(datos(tarjetas()[1])).toContain(['Área / Sucursal', 'Operaciones · Sin sucursal']);
    });

    it('mientras la lista se recarga no se ven las tarjetas', () => {
        fixture.componentInstance.cargando = true;
        fixture.detectChanges();

        expect(tarjetas().length).toBe(0);
        expect(el().querySelector('table')).toBeNull();
    });

    it('los días en proceso pasan a rojo después de 30, igual que en la tabla', () => {
        expect(dato(tarjetas()[0], 'Días en proceso').querySelector('span.rounded')!.className).toContain('bg-red-100');
    });

    it('las aprobaciones cumplidas salen en verde y las pendientes en gris', () => {
        const [ag, dir, rh] = Array.from(dato(tarjetas()[0], 'Aprobaciones').querySelectorAll('span.rounded'));
        expect(ag.className).toContain('bg-green-100');
        expect(dir.className).toContain('bg-gray-100');
        expect(rh.className).toContain('bg-gray-100');
    });

    it('el título y el botón llevan a la vacante', () => {
        const t = tarjetas()[0];
        expect(t.querySelector('[data-testid="tarjeta-titulo"] a')!.getAttribute('href')).toBe('/rrhh/reclutamiento/11');
        const boton = t.querySelector('[data-testid="tarjeta-acciones"] a')!;
        expect(boton.getAttribute('href')).toBe('/rrhh/reclutamiento/11');
        expect(texto(boton)).toContain('Ver vacante');
    });

    it('el semáforo de la tarjeta cambia la prioridad igual que en la tabla', () => {
        const semaforo = fixture.debugElement.queryAll(By.directive(PrioridadSemaforoComponent))[0].componentInstance as PrioridadSemaforoComponent;
        expect(semaforo.prioridad).toBe('Alta');

        semaforo.cambiar.emit('Baja');

        expect(servicio.cambiarPrioridad).toHaveBeenCalledOnceWith(11, 'Baja');
    });

    it('una vacante cancelada no tiene semáforo en la tarjeta', () => {
        expect(tarjetas()[1].querySelector('[data-testid="prioridad-boton"]')).toBeNull();
    });

    it('en celular la lista no va dentro de una caja blanca: las tarjetas son la caja', () => {
        const caja = el().querySelector('app-tabla-responsiva')!.parentElement!;
        expect(caja.className).toContain('max-sm:!bg-transparent');
        expect(caja.className).toContain('max-sm:!border-0');
        expect(caja.className).toContain('max-sm:!shadow-none');
    });

    it('al pasar a pantalla grande vuelve la tabla', () => {
        movil$.next(false);
        fixture.detectChanges();
        expect(el().querySelector('table')).not.toBeNull();
        expect(tarjetas().length).toBe(0);
    });
});
