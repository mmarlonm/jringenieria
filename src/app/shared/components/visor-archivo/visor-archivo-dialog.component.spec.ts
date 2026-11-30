import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { VisorArchivoDialogComponent, abrirVisorArchivo, tipoDeVista } from './visor-archivo-dialog.component';

describe('VisorArchivoDialogComponent', () => {
    let fixture: ComponentFixture<VisorArchivoDialogComponent>;

    async function crear(data: any) {
        await TestBed.configureTestingModule({
            imports: [VisorArchivoDialogComponent, NoopAnimationsModule],
            providers: [{ provide: MAT_DIALOG_DATA, useValue: data }]
        }).compileComponents();
        fixture = TestBed.createComponent(VisorArchivoDialogComponent);
        fixture.detectChanges();
    }

    it('Elige_la_vista_por_extension', () => {
        expect(tipoDeVista('spei.PDF')).toBe('pdf');
        expect(tipoDeVista('foto.jpg')).toBe('imagen');
        expect(tipoDeVista('memoria.docx')).toBe('docx');
        expect(tipoDeVista('factura.xml')).toBe('texto');
        expect(tipoDeVista('lista.xlsx')).toBe('otro');
        expect(tipoDeVista('sin-extension')).toBe('otro');
    });

    it('Un_PDF_se_muestra_en_un_iframe_con_su_tipo_aunque_llegue_como_octet_stream', async () => {
        const crear$ = spyOn(URL, 'createObjectURL').and.callThrough();
        await crear({ nombre: 'oc.pdf', blob: new Blob(['%PDF-1.4'], { type: 'application/octet-stream' }) });

        expect(fixture.nativeElement.querySelector('iframe')).toBeTruthy();
        const blobUsado = crear$.calls.mostRecent().args[0] as Blob;
        expect(blobUsado.type).toBe('application/pdf');
    });

    it('Una_imagen_se_muestra_como_img', async () => {
        await crear({ nombre: 'comprobante.png', blob: new Blob(['x']) });
        expect(fixture.nativeElement.querySelector('img')).toBeTruthy();
    });

    it('El_texto_XML_se_muestra_sin_interpretar_HTML', async () => {
        await crear({ nombre: 'cfdi.xml', blob: new Blob(['<b id="x">hola</b>']) });
        // Blob.text() es asíncrono de verdad (no avanza con fakeAsync)
        await new Promise((r) => setTimeout(r, 50));
        fixture.detectChanges();
        const pre = fixture.nativeElement.querySelector('pre') as HTMLElement;
        expect(pre.textContent).toContain('<b id="x">hola</b>');
        expect(fixture.nativeElement.querySelector('#x')).toBeNull();
    });

    it('Un_formato_sin_vista_ofrece_descargar', async () => {
        await crear({ nombre: 'lista.xlsx', blob: new Blob(['x']) });
        expect(fixture.nativeElement.querySelector('[data-testid="visor-sin-vista"]')).toBeTruthy();
    });

    it('Descargar_usa_la_funcion_que_le_pasan', async () => {
        const onDescargar = jasmine.createSpy('onDescargar');
        await crear({ nombre: 'oc.pdf', blob: new Blob(['x']), onDescargar });
        (fixture.nativeElement.querySelector('[data-testid="visor-descargar"]') as HTMLButtonElement).click();
        expect(onDescargar).toHaveBeenCalled();
    });

    it('Libera_la_URL_del_blob_al_cerrar', async () => {
        const revocar = spyOn(URL, 'revokeObjectURL').and.callThrough();
        await crear({ nombre: 'oc.pdf', blob: new Blob(['x']) });
        fixture.destroy();
        expect(revocar).toHaveBeenCalled();
    });

    it('abrirVisorArchivo_abre_el_dialogo_con_el_blob', () => {
        const dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
        const blob = new Blob(['x']);
        abrirVisorArchivo(dialog, 'oc.pdf', blob);
        expect(dialog.open).toHaveBeenCalledWith(VisorArchivoDialogComponent, jasmine.objectContaining({
            data: jasmine.objectContaining({ nombre: 'oc.pdf', blob })
        }));
    });
});
