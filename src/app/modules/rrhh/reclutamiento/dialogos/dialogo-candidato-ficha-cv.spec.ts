import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { PreviewDocumentoDialogComponent } from '../../expediente/preview-documento-dialog.component';
import { ReclutamientoService } from '../reclutamiento.service';
import { Candidato } from '../reclutamiento.types';
import { DialogoCandidatoFichaComponent } from './dialogo-candidato-ficha.component';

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

describe('DialogoCandidatoFichaComponent: CV como archivo', () => {
    let fixture: ComponentFixture<DialogoCandidatoFichaComponent>;
    let componente: DialogoCandidatoFichaComponent;
    let servicio: jasmine.SpyObj<ReclutamientoService>;
    let dialogo: jasmine.SpyObj<MatDialog>;

    async function crear(c: Candidato): Promise<void> {
        servicio = jasmine.createSpyObj<ReclutamientoService>('ReclutamientoService', ['obtenerCandidato', 'descargarCv']);
        servicio.obtenerCandidato.and.returnValue(of(c));
        servicio.descargarCv.and.returnValue(of(new Blob(['contenido'])));
        dialogo = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);

        await TestBed.configureTestingModule({
            imports: [DialogoCandidatoFichaComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                { provide: ReclutamientoService, useValue: servicio },
                { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
                { provide: MAT_DIALOG_DATA, useValue: { candidatoId: c.candidatoId } }
            ]
        })
            // El componente trae MatDialogModule en sus imports: el MatDialog propio se sustituye a nivel de componente.
            .overrideComponent(DialogoCandidatoFichaComponent, { add: { providers: [{ provide: MatDialog, useValue: dialogo }] } })
            .compileComponents();

        fixture = TestBed.createComponent(DialogoCandidatoFichaComponent);
        componente = fixture.componentInstance;
        fixture.detectChanges();
    }

    const pantalla = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    const boton = (texto: string) =>
        Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) => b.textContent?.includes(texto));

    beforeEach(() => {
        spyOn(URL, 'createObjectURL').and.returnValue('blob:prueba');
        spyOn(URL, 'revokeObjectURL');
    });

    it('sin archivo de CV no muestra «Ver CV»', async () => {
        await crear(candidato());

        expect(boton('Ver CV')).toBeUndefined();
    });

    it('con archivo de CV muestra su nombre y tamaño', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 850 * 1024, cvArchivoFecha: '2026-12-01T09:00:00' }));

        expect(pantalla()).toContain('cv-ana.pdf');
        expect(pantalla()).toContain('850 KB');
        expect(boton('Ver CV')).toBeDefined();
    });

    it('un PDF se abre dentro de la app, descargado con sesión', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 2048 }));
        dialogo.open.and.returnValue({ afterClosed: () => of(undefined) } as any);

        boton('Ver CV')!.click();

        expect(servicio.descargarCv).toHaveBeenCalledOnceWith(5);
        expect(dialogo.open).toHaveBeenCalledOnceWith(
            PreviewDocumentoDialogComponent,
            jasmine.objectContaining({ data: jasmine.objectContaining({ nombre: 'cv-ana.pdf', tipo: 'pdf' }) })
        );
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prueba');
    });

    it('un Word no tiene vista previa: se descarga', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.docx', cvArchivoTamano: 2048 }));
        const clic = spyOn(HTMLAnchorElement.prototype, 'click');

        boton('Ver CV')!.click();

        expect(servicio.descargarCv).toHaveBeenCalledOnceWith(5);
        expect(dialogo.open).not.toHaveBeenCalled();
        expect(clic).toHaveBeenCalledTimes(1);
    });

    it('«Descargar» baja el archivo aunque sea PDF', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 2048 }));
        const clic = spyOn(HTMLAnchorElement.prototype, 'click');

        boton('Descargar')!.click();

        expect(dialogo.open).not.toHaveBeenCalled();
        expect(clic).toHaveBeenCalledTimes(1);
    });

    it('si el servidor no entrega el archivo, muestra su mensaje', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 2048 }));
        const alerta = spyOn(window, 'alert');
        servicio.descargarCv.and.returnValue(throwError(() => ({ error: { mensaje: 'El archivo del CV ya no existe.' } })));

        boton('Ver CV')!.click();

        expect(alerta).toHaveBeenCalledWith('El archivo del CV ya no existe.');
        expect(dialogo.open).not.toHaveBeenCalled();
        expect(componente.abriendoCv).toBeFalse();
    });

    it('con la descarga como blob, el mensaje de error del servidor llega dentro de un Blob y también se muestra', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 2048 }));
        const alerta = spyOn(window, 'alert');
        const cuerpo = new Blob([JSON.stringify({ mensaje: 'El candidato no tiene un CV cargado.' })], { type: 'application/json' });
        servicio.descargarCv.and.returnValue(throwError(() => ({ status: 404, error: cuerpo })));

        boton('Ver CV')!.click();
        await new Promise((r) => setTimeout(r, 50)); // Blob.text() es asíncrono

        expect(alerta).toHaveBeenCalledOnceWith('El candidato no tiene un CV cargado.');
    });

    it('si el error no trae mensaje legible, usa uno genérico', async () => {
        await crear(candidato({ cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 2048 }));
        const alerta = spyOn(window, 'alert');
        servicio.descargarCv.and.returnValue(throwError(() => ({ status: 500, error: new Blob(['<html>fallo</html>']) })));

        boton('Ver CV')!.click();
        await new Promise((r) => setTimeout(r, 50));

        expect(alerta).toHaveBeenCalledOnceWith('No se pudo abrir el CV.');
    });
});
