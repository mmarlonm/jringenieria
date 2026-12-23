import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { TAMANO_MAXIMO_CV } from '../cv-archivo.utils';
import { ReclutamientoService } from '../reclutamiento.service';
import { Candidato, TextoCvExtraido } from '../reclutamiento.types';
import { DialogoCandidatoComponent } from './dialogo-candidato.component';

function candidato(parcial: Partial<Candidato> = {}): Candidato {
    return {
        candidatoId: 5,
        requisicionId: 10,
        requisicionFolio: 'REQ-1',
        requisicionPuesto: 'Ingeniero',
        nombre: 'Ana Pérez',
        fuente: 'LinkedIn',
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

const TEXTO: TextoCvExtraido = { texto: 'Ingeniera con 5 años de experiencia', caracteres: 35, truncado: false, sinTexto: false };

function pdf(nombre = 'cv.pdf', tamano = 2048): File {
    // El contenido real no importa: el tamaño que se valida es el que se declara.
    const archivo = new File(['%PDF-1.4'], nombre, { type: 'application/pdf' });
    Object.defineProperty(archivo, 'size', { value: tamano });
    return archivo;
}

describe('DialogoCandidatoComponent: CV como archivo', () => {
    let fixture: ComponentFixture<DialogoCandidatoComponent>;
    let componente: DialogoCandidatoComponent;
    let servicio: jasmine.SpyObj<ReclutamientoService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<DialogoCandidatoComponent>>;

    async function crear(data: { requisicionId: number; candidato?: Candidato }): Promise<void> {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', [
            'crearCandidato',
            'actualizarCandidato',
            'extraerTextoCv',
            'subirCv',
            'eliminarCv'
        ]);
        servicio.extraerTextoCv.and.returnValue(of(TEXTO));
        servicio.crearCandidato.and.returnValue(of(candidato({ candidatoId: 99 })));
        servicio.actualizarCandidato.and.returnValue(of(candidato()));
        servicio.subirCv.and.returnValue(of({ nombre: 'cv.pdf', tamano: 2048, fecha: '2026-12-22T10:00:00' }));
        servicio.eliminarCv.and.returnValue(of(void 0));
        dialogRef = jasmine.createSpyObj<MatDialogRef<DialogoCandidatoComponent>>('MatDialogRef', ['close']);

        await TestBed.configureTestingModule({
            imports: [DialogoCandidatoComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: ReclutamientoService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(DialogoCandidatoComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    }

    /** Simula elegir un archivo en el selector (el valor se limpia para poder elegir el mismo otra vez). */
    function elegir(archivo: File): { value: string } {
        const destino = { files: [archivo], value: 'C:\\fakepath\\' + archivo.name };
        componente.seleccionarArchivo({ target: destino } as unknown as Event);
        fixture.detectChanges();
        return destino;
    }

    const texto = () => componente.form.get('cvTexto')!.value as string;
    const pantalla = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    describe('al elegir el archivo', () => {
        beforeEach(async () => crear({ requisicionId: 10 }));

        it('el selector solo ofrece PDF y Word (.docx)', () => {
            const input = (fixture.nativeElement as HTMLElement).querySelector('input[type=file]') as HTMLInputElement;
            expect(input.accept).toBe('.pdf,.docx');
        });

        it('rechaza un Word antiguo (.doc) sin consultar al servidor', () => {
            elegir(pdf('cv.doc'));

            expect(servicio.extraerTextoCv).not.toHaveBeenCalled();
            expect(componente.archivo).toBeNull();
            expect(pantalla()).toContain('Word antiguos');
        });

        it('rechaza un archivo de más de 5 MB sin consultar al servidor', () => {
            elegir(pdf('cv.pdf', TAMANO_MAXIMO_CV + 1));

            expect(servicio.extraerTextoCv).not.toHaveBeenCalled();
            expect(componente.archivo).toBeNull();
            expect(pantalla()).toContain('pesa más de 5 MB');
        });

        it('limpia el selector para poder elegir de nuevo el mismo archivo', () => {
            const destino = elegir(pdf());
            expect(destino.value).toBe('');
        });

        it('llena la caja de texto del CV cuando estaba vacía', () => {
            elegir(pdf());

            expect(servicio.extraerTextoCv).toHaveBeenCalledTimes(1);
            expect(texto()).toBe(TEXTO.texto);
            expect(componente.archivo?.name).toBe('cv.pdf');
            expect(componente.textoPropuesto).toBeNull();
        });

        it('avisa que el PDF no trae texto, conserva el archivo y no toca la caja', () => {
            servicio.extraerTextoCv.and.returnValue(of({ texto: '', caracteres: 0, truncado: false, sinTexto: true }));

            elegir(pdf());

            expect(componente.archivo).not.toBeNull();
            expect(texto()).toBe('');
            expect(pantalla()).toContain('escaneado');
        });

        it('avisa cuando el texto se recortó', () => {
            servicio.extraerTextoCv.and.returnValue(of({ ...TEXTO, caracteres: 20000, truncado: true }));

            elegir(pdf());

            expect(texto()).toBe(TEXTO.texto);
            expect(pantalla()).toContain('se recortó');
        });

        it('si el servidor no puede leerlo, muestra su mensaje y no adjunta el archivo', () => {
            servicio.extraerTextoCv.and.returnValue(
                throwError(() => ({ error: { mensaje: 'No se pudo leer el archivo. Verifica que no esté dañado ni protegido con contraseña.' } }))
            );

            elegir(pdf());

            expect(componente.archivo).toBeNull();
            expect(pantalla()).toContain('protegido con contraseña');
        });

        it('quitar el archivo elegido lo descarta pero deja el texto ya llenado', () => {
            elegir(pdf());

            componente.quitarArchivoNuevo();

            expect(componente.archivo).toBeNull();
            expect(texto()).toBe(TEXTO.texto);
        });
    });

    describe('cuando la caja ya tiene texto', () => {
        beforeEach(async () => {
            await crear({ requisicionId: 10 });
            componente.form.patchValue({ cvTexto: 'Texto que RRHH ya escribió' });
        });

        it('lo conserva y ofrece el texto del archivo aparte', () => {
            elegir(pdf());

            expect(texto()).toBe('Texto que RRHH ya escribió');
            expect(componente.textoPropuesto).toBe(TEXTO.texto);
        });

        it('usarTextoDelArchivo reemplaza el texto y quita la oferta', () => {
            elegir(pdf());

            componente.usarTextoDelArchivo();

            expect(texto()).toBe(TEXTO.texto);
            expect(componente.textoPropuesto).toBeNull();
        });
    });

    describe('al registrar un candidato nuevo', () => {
        beforeEach(async () => {
            await crear({ requisicionId: 10 });
            componente.form.patchValue({ nombre: 'Luis Gómez' });
        });

        it('guarda al candidato y después sube el archivo a su id', () => {
            const archivo = pdf();
            elegir(archivo);

            componente.guardar();

            expect(servicio.crearCandidato).toHaveBeenCalledTimes(1);
            expect(servicio.subirCv).toHaveBeenCalledOnceWith(99, archivo);
            expect(dialogRef.close).toHaveBeenCalledOnceWith(jasmine.objectContaining({ candidatoId: 99 }));
        });

        it('sin archivo no intenta subir nada', () => {
            componente.guardar();

            expect(servicio.subirCv).not.toHaveBeenCalled();
            expect(dialogRef.close).toHaveBeenCalledTimes(1);
        });

        it('si la subida falla, el candidato ya quedó guardado: avisa y cierra con él', () => {
            const alerta = spyOn(window, 'alert');
            servicio.subirCv.and.returnValue(throwError(() => ({ error: { mensaje: 'El contenido del archivo no corresponde a su extensión.' } })));
            elegir(pdf());

            componente.guardar();

            expect(alerta).toHaveBeenCalledWith(jasmine.stringMatching(/candidato.*guard/i));
            expect(alerta).toHaveBeenCalledWith(jasmine.stringMatching(/no corresponde a su extensión/));
            expect(dialogRef.close).toHaveBeenCalledOnceWith(jasmine.objectContaining({ candidatoId: 99 }));
            expect(componente.guardando).toBeFalse();
        });

        it('si el candidato no se pudo guardar, no sube el archivo', () => {
            spyOn(window, 'alert');
            servicio.crearCandidato.and.returnValue(throwError(() => ({ error: { mensaje: 'Datos inválidos' } })));
            elegir(pdf());

            componente.guardar();

            expect(servicio.subirCv).not.toHaveBeenCalled();
            expect(dialogRef.close).not.toHaveBeenCalled();
        });
    });

    describe('al editar un candidato que ya tiene CV', () => {
        const conCv = () =>
            candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 850 * 1024, cvArchivoFecha: '2026-12-01T09:00:00' });

        beforeEach(async () => crear({ requisicionId: 10, candidato: conCv() }));

        it('muestra el archivo actual con su tamaño', () => {
            expect(pantalla()).toContain('cv-ana.pdf');
            expect(pantalla()).toContain('850 KB');
        });

        it('si se elige otro archivo, lo sube y no borra nada aparte', () => {
            const nuevo = pdf('cv-nuevo.pdf');
            elegir(nuevo);

            componente.guardar();

            expect(servicio.actualizarCandidato).toHaveBeenCalledTimes(1);
            expect(servicio.subirCv).toHaveBeenCalledOnceWith(5, nuevo);
            expect(servicio.eliminarCv).not.toHaveBeenCalled();
        });

        it('quitar el CV actual lo elimina al guardar, no antes', () => {
            componente.marcarQuitarCv(true);
            fixture.detectChanges();
            expect(servicio.eliminarCv).not.toHaveBeenCalled();
            expect(pantalla()).toContain('Se quitará al guardar');

            componente.guardar();

            expect(servicio.eliminarCv).toHaveBeenCalledOnceWith(5);
            expect(servicio.subirCv).not.toHaveBeenCalled();
        });

        it('deshacer el quitado no elimina nada', () => {
            componente.marcarQuitarCv(true);
            componente.marcarQuitarCv(false);

            componente.guardar();

            expect(servicio.eliminarCv).not.toHaveBeenCalled();
        });

        it('sin tocar el CV, guardar solo actualiza los datos', () => {
            componente.guardar();

            expect(servicio.actualizarCandidato).toHaveBeenCalledTimes(1);
            expect(servicio.subirCv).not.toHaveBeenCalled();
            expect(servicio.eliminarCv).not.toHaveBeenCalled();
            expect(dialogRef.close).toHaveBeenCalledTimes(1);
        });
    });
});
