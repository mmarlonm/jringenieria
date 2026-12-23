import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ReclutamientoService } from '../reclutamiento.service';
import { Candidato } from '../reclutamiento.types';
import { DialogoCandidatoComponent } from './dialogo-candidato.component';

/**
 * El formulario de candidato es alto (campos, archivo del CV, texto del CV y dos avisos). Los estilos globales quitan el tope de alto
 * de `mat-dialog-content`, así que sin la clase `dialogo-alto` el diálogo crece más que la pantalla y lo de abajo, incluidos los
 * botones, queda cortado y sin scroll. Estas pruebas miden el diseño real en el navegador.
 */
describe('DialogoCandidatoComponent (diseño en pantallas chicas)', () => {
    let dialog: MatDialog;

    const candidato = {
        candidatoId: 5, requisicionId: 10, requisicionFolio: 'REQ-1', requisicionPuesto: 'Asesor', nombre: 'Ana Pérez', fuente: 'LinkedIn',
        avisoPrivacidadAceptado: true, fechaPrimerContacto: '2026-11-01', estatus: 'Nuevo', calificacionIncompleta: false,
        creadoEn: '2026-11-01', entrevistas: [], evaluaciones: [], cvTexto: 'Texto largo del CV. '.repeat(40),
        cvArchivoNombre: 'cv-ana.pdf', cvArchivoTamano: 250 * 1024
    } as Candidato;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [MatDialogModule, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: ReclutamientoService, useValue: jasmine.createSpyObj('ReclutamientoService', ['crearCandidato']) }]
        });
        dialog = TestBed.inject(MatDialog);
        dialog.open(DialogoCandidatoComponent, { data: { requisicionId: 10, candidato } });
        TestBed.inject(ApplicationRef).tick();
        await new Promise((resolver) => setTimeout(resolver, 50));
    });

    afterEach(() => dialog.closeAll());

    const panel = () => document.querySelector('.mat-mdc-dialog-container') as HTMLElement;

    it('los_campos_tienen_tope_de_alto_y_scroll_propio', () => {
        const contenido = panel().querySelector('mat-dialog-content') as HTMLElement;
        const estilo = getComputedStyle(contenido);

        expect(estilo.maxHeight).withContext(`max-height del contenido: ${estilo.maxHeight}`).not.toBe('none');
        expect(['auto', 'scroll']).withContext(`overflow-y del contenido: ${estilo.overflowY}`).toContain(estilo.overflowY);
        expect(contenido.getBoundingClientRect().height)
            .withContext(`alto del contenido ${contenido.getBoundingClientRect().height} vs pantalla ${window.innerHeight}`)
            .toBeLessThanOrEqual(window.innerHeight);
        expect(contenido.scrollHeight)
            .withContext('el contenido debe ser más alto que su caja (si no, no hay nada que desplazar)')
            .toBeGreaterThan(contenido.clientHeight);
    });

    it('los_botones_quedan_dentro_de_la_pantalla_sin_desplazar', () => {
        const botones = Array.from(panel().querySelectorAll('button[type="submit"], button[mat-dialog-close]')) as HTMLElement[];
        const textos = botones.map((b) => b.textContent?.trim());

        expect(textos).toContain('Cancelar');
        expect(textos.some((t) => t === 'Actualizar')).withContext(`botones: ${textos.join(' | ')}`).toBeTrue();
        for (const boton of botones) {
            const caja = boton.getBoundingClientRect();
            expect(caja.bottom).withContext(`base de «${boton.textContent?.trim()}» ${caja.bottom} vs pantalla ${window.innerHeight}`).toBeLessThanOrEqual(window.innerHeight);
            expect(caja.top).toBeGreaterThanOrEqual(0);
        }
    });
});
