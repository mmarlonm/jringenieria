import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, map, of, throwError } from 'rxjs';
import { ChatIaService } from 'app/core/services/chat-ia.service';
import { PrioridadSemaforoComponent } from '../prioridad-semaforo/prioridad-semaforo.component';
import { ReclutamientoService } from '../reclutamiento.service';
import { Candidato, RequisicionDetalle } from '../reclutamiento.types';
import { RequisicionDetalleComponent } from './requisicion-detalle.component';

function candidato(parcial: Partial<Candidato>): Candidato {
    return {
        candidatoId: 1,
        requisicionId: 10,
        requisicionFolio: 'REQ-1',
        requisicionPuesto: 'Ingeniero',
        nombre: 'Ana',
        fuente: 'Web',
        avisoPrivacidadAceptado: true,
        fechaPrimerContacto: '2026-11-01',
        estatus: 'Nuevo',
        calificacionIncompleta: false,
        creadoEn: '2026-11-01',
        entrevistas: [],
        evaluaciones: [],
        ...parcial
    };
}

const VACANTE: RequisicionDetalle = {
    requisicionId: 10,
    folio: 'REQ-1',
    areaOSolicitante: 'Ingeniería',
    puesto: 'Ingeniero de software',
    tipo: 'NuevaCreacion',
    fechaSolicitud: '2026-10-01',
    estatus: 'Publicada',
    prioridad: 'Alta',
    diasEnProceso: 20,
    numeroPlazas: 2,
    plazasCubiertas: 0,
    razonSocial: 'JR',
    validacionRrhh: true,
    aprobacionAdminGeneral: true,
    aprobacionDireccion: true,
    totalCandidatos: 3,
    perfilRequerido: 'C# y .NET',
    creadoEn: '2026-10-01',
    candidatos: [
        candidato({ candidatoId: 1, nombre: 'Alta Afinidad', consentimientoIa: true, puntajeIa: 4.8, calificacionGeneral: 4.5 }),
        candidato({ candidatoId: 2, nombre: 'Baja Afinidad', consentimientoIa: true, puntajeIa: 2.0, calificacionGeneral: 3.0 }),
        candidato({ candidatoId: 3, nombre: 'Sin Analizar', consentimientoIa: false, puntajeIa: null })
    ]
};

describe('RequisicionDetalleComponent', () => {
    let fixture: ComponentFixture<RequisicionDetalleComponent>;
    let componente: RequisicionDetalleComponent;
    let servicio: jasmine.SpyObj<ReclutamientoService>;
    let chat: jasmine.SpyObj<ChatIaService>;
    let movil$: BehaviorSubject<boolean>;

    beforeEach(async () => {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', ['obtenerRequisicion', 'analizarRequisicionIa', 'cambiarPrioridad']);
        // Una copia por carga: algunas pruebas modifican al candidato y no deben contaminar a las demás.
        servicio.obtenerRequisicion.and.callFake(() => of(JSON.parse(JSON.stringify(VACANTE)) as RequisicionDetalle));
        chat = jasmine.createSpyObj<ChatIaService>('ChatIaService', ['setContext', 'clearContext']);
        movil$ = new BehaviorSubject<boolean>(false);

        await TestBed.configureTestingModule({
            imports: [RequisicionDetalleComponent, MatIconTestingModule, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                { provide: ReclutamientoService, useValue: servicio },
                { provide: ChatIaService, useValue: chat },
                { provide: BreakpointObserver, useValue: { observe: () => movil$.pipe(map((matches) => ({ matches, breakpoints: {} }))) } },
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '10' }) } } }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(RequisicionDetalleComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    });

    function filas(): string[] {
        const trs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
        return trs.map((tr) => (tr.textContent ?? '').replace(/\s+/g, ' ').trim());
    }

    it('al cargar la vacante entrega al chat solo candidatos con consentimiento de IA', () => {
        expect(chat.setContext).toHaveBeenCalledTimes(1);
        const [modulo, datos] = chat.setContext.calls.mostRecent().args as [string, any];
        expect(modulo).toContain('REQ-1');
        expect(datos.totalCandidatos).toBe(3);
        expect(datos.candidatosNoCompartidosConIa).toBe(1);
        expect(JSON.stringify(datos)).not.toContain('Sin Analizar');
    });

    it('al salir de la pantalla limpia el contexto del chat', () => {
        fixture.destroy();
        expect(chat.clearContext).toHaveBeenCalled();
    });

    it('muestra todos los candidatos por defecto en el orden del ranking', () => {
        const f = filas();
        expect(f.length).toBe(3);
        expect(f[0]).toContain('Alta Afinidad');
        expect(f[2]).toContain('Sin Analizar');
    });

    it('el filtro de sugeridos solo muestra a quien alcanza el umbral y conserva su posición', () => {
        componente.filtroIa = 'sugeridos';
        fixture.detectChanges();

        const f = filas();
        expect(f.length).toBe(1);
        expect(f[0]).toContain('Alta Afinidad');
        expect(componente.posicionRanking(componente.requisicion!.candidatos[0])).toBe(1);
    });

    it('el filtro sin analizar conserva la posición real del ranking', () => {
        componente.filtroIa = 'sinAnalizar';
        fixture.detectChanges();

        const f = filas();
        expect(f.length).toBe(1);
        expect(f[0]).toContain('Sin Analizar');
        expect(componente.posicionRanking(componente.requisicion!.candidatos[2])).toBe(3);
    });

    it('al analizar elegibles muestra los totales y el motivo de cada omitido', () => {
        servicio.analizarRequisicionIa.and.returnValue(of({
            requisicionId: 10,
            totalCandidatos: 3,
            totalAnalizados: 2,
            totalOmitidos: 1,
            omitidos: [{ candidatoId: 3, nombre: 'Sin Analizar', motivo: 'Se requiere consentimiento para análisis automatizado' }],
            resultados: []
        }));
        const alerta = spyOn(window, 'alert');

        componente.analizarElegiblesIa();

        const mensaje = alerta.calls.mostRecent().args[0] as string;
        expect(mensaje).toContain('Analizados exitosamente: 2');
        expect(mensaje).toContain('Candidatos omitidos: 1');
        expect(mensaje).toContain('Sin Analizar: Se requiere consentimiento para análisis automatizado');
        expect(servicio.obtenerRequisicion).toHaveBeenCalledTimes(2);
    });

    describe('semáforo de prioridad', () => {
        function semaforo(): PrioridadSemaforoComponent {
            return fixture.debugElement.query(By.directive(PrioridadSemaforoComponent)).componentInstance;
        }

        it('muestra la prioridad y el estatus de la vacante en el encabezado', () => {
            expect(semaforo().prioridad).toBe('Alta');
            expect(semaforo().estatus).toBe('Publicada');
        });

        it('al cambiar la prioridad la guarda y recarga la vacante', () => {
            servicio.cambiarPrioridad.and.returnValue(of({ ...VACANTE, prioridad: 'Baja' }));

            semaforo().cambiar.emit('Baja');

            expect(servicio.cambiarPrioridad).toHaveBeenCalledOnceWith(10, 'Baja');
            expect(servicio.obtenerRequisicion).toHaveBeenCalledTimes(2);
        });

        it('si el API rechaza el cambio avisa con su mensaje y no recarga', () => {
            const alerta = spyOn(window, 'alert');
            servicio.cambiarPrioridad.and.returnValue(throwError(() => ({ error: { mensaje: 'Vacante cerrada.' } })));

            componente.cambiarPrioridad('Baja');

            expect(alerta).toHaveBeenCalledOnceWith('Vacante cerrada.');
            expect(servicio.obtenerRequisicion).toHaveBeenCalledTimes(1);
        });
    });

    describe('en celular', () => {
        const el = () => fixture.nativeElement as HTMLElement;
        const tarjetas = () => Array.from(el().querySelectorAll('app-tarjeta-fila')) as HTMLElement[];
        const texto = (n: Element) => n.textContent!.replace(/\s+/g, ' ').trim();
        const datos = (t: Element) => Array.from(t.querySelectorAll('app-tarjeta-dato')).map((d) => [texto(d.children[0]), texto(d.children[1])]);

        beforeEach(() => {
            movil$.next(true);
            fixture.detectChanges();
        });

        it('los candidatos se ven como tarjetas, en el orden del ranking, y no como tabla', () => {
            expect(el().querySelector('table')).toBeNull();
            expect(tarjetas().map((t) => texto(t.querySelector('[data-testid="tarjeta-titulo"]')!))).toEqual([
                '#1 Alta Afinidad',
                '#2 Baja Afinidad',
                '#3 Sin Analizar'
            ]);
        });

        it('cada tarjeta lleva estatus, origen, calificación, IA, desglose y privacidad', () => {
            const t = tarjetas()[0];
            expect(texto(t.querySelector('[data-testid="tarjeta-insignia"]')!)).toBe('Nuevo');
            expect(texto(t.querySelector('[data-testid="tarjeta-subtitulo"]')!)).toContain('Web');
            const d = datos(t);
            expect(d).toContain(['Calificación (1-5)', '4.5 / 5.0']);
            expect(d).toContain(['Preselección IA', '4.8 / 5.0']);
            expect(d.find(([etiqueta]) => etiqueta === 'Desglose')![1]).toContain('Ent:');
            expect(d).toContain(['Privacidad', 'Sí']);
        });

        it('el desglose ocupa todo el ancho de la tarjeta y la calificación va en media columna', () => {
            const dato = (etiqueta: string) =>
                Array.from(tarjetas()[0].querySelectorAll('app-tarjeta-dato')).find((d) => texto(d.children[0]) === etiqueta)!;
            expect(dato('Desglose').classList).toContain('col-span-2');
            expect(dato('Calificación (1-5)').classList).not.toContain('col-span-2');
        });

        it('un candidato sin análisis de IA lo dice', () => {
            expect(datos(tarjetas()[2])).toContain(['Preselección IA', 'Sin análisis']);
        });

        it('el nombre abre la ficha y las acciones están como botones con texto', () => {
            const abrir = spyOn(componente, 'abrirFichaCandidato');
            (tarjetas()[1].querySelector('[data-testid="tarjeta-titulo"] button') as HTMLButtonElement).click();
            expect(abrir).toHaveBeenCalledWith(componente.requisicion!.candidatos[1]);

            const acciones = Array.from(tarjetas()[0].querySelectorAll('[data-testid="tarjeta-acciones"] button')).map((b) => texto(b));
            expect(acciones).toEqual(['Ver ficha', 'Registrar entrevista', 'Registrar evaluación', 'Descartar']);
        });

        it('las acciones de la tarjeta usan los mismos métodos que la tabla', () => {
            const entrevista = spyOn(componente, 'abrirEntrevista');
            const evaluacion = spyOn(componente, 'abrirEvaluacion');
            const descarte = spyOn(componente, 'abrirDescarte');
            const botones = Array.from(tarjetas()[0].querySelectorAll('[data-testid="tarjeta-acciones"] button')) as HTMLButtonElement[];

            botones[1].click();
            botones[2].click();
            botones[3].click();

            const c = componente.requisicion!.candidatos[0];
            expect(entrevista).toHaveBeenCalledWith(c, jasmine.anything());
            expect(evaluacion).toHaveBeenCalledWith(c, 'Psicometrica', jasmine.anything());
            expect(descarte).toHaveBeenCalledWith(c, jasmine.anything());
        });

        it('sin aviso de privacidad no se puede entrevistar ni evaluar', () => {
            const botones = Array.from(tarjetas()[0].querySelectorAll('[data-testid="tarjeta-acciones"] button')) as HTMLButtonElement[];
            expect(botones[1].disabled).toBeFalse();

            componente.requisicion!.candidatos[0].avisoPrivacidadAceptado = false;
            fixture.detectChanges();

            const despues = Array.from(tarjetas()[0].querySelectorAll('[data-testid="tarjeta-acciones"] button')) as HTMLButtonElement[];
            expect(despues[1].disabled).toBeTrue();
            expect(despues[2].disabled).toBeTrue();
            expect(datos(tarjetas()[0])).toContain(['Privacidad', 'No']);
        });

        it('un candidato descartado ya no ofrece Descartar', () => {
            componente.requisicion!.candidatos[0].estatus = 'Descartado';
            fixture.detectChanges();
            const acciones = Array.from(tarjetas()[0].querySelectorAll('[data-testid="tarjeta-acciones"] button')).map((b) => texto(b));
            expect(acciones).not.toContain('Descartar');
        });

        it('el filtro de IA también filtra las tarjetas', () => {
            componente.filtroIa = 'sugeridos';
            fixture.detectChanges();
            expect(tarjetas().map((t) => texto(t.querySelector('[data-testid="tarjeta-titulo"]')!))).toEqual(['#1 Alta Afinidad']);
        });
    });

    describe('que la pantalla no se salga del ancho del celular', () => {
        const el = () => fixture.nativeElement as HTMLElement;

        it('los botones del encabezado de la vacante saltan de línea', () => {
            expect(el().querySelector('[data-testid="acciones-encabezado"]')!.className).toContain('flex-wrap');
        });

        it('el título del ranking y sus botones se apilan en celular y van en fila en pantalla grande', () => {
            const cabecera = el().querySelector('[data-testid="cabecera-candidatos"]')!;
            expect(cabecera.className).toContain('flex-col');
            expect(cabecera.className).toContain('sm:flex-row');
            expect(el().querySelector('[data-testid="acciones-candidatos"]')!.className).toContain('flex-wrap');
        });

        it('la lista de candidatos no va dentro de una caja blanca en celular', () => {
            const caja = el().querySelector('app-tabla-responsiva')!.parentElement!;
            expect(caja.className).toContain('max-sm:!bg-transparent');
        });
    });
});
