import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { renderAsync } from 'docx-preview';
import { sanearVinculos } from '../../../modules/admin/engineering/control-ejecucion/visor-documento-dialog/visor-documento-dialog.component';

export type TipoVisor = 'pdf' | 'imagen' | 'docx' | 'texto' | 'otro';

export interface VisorArchivoData {
    nombre: string;
    blob: Blob;
    /** Si no se da, «Descargar» guarda el mismo blob con su nombre. */
    onDescargar?: () => void;
}

const IMAGENES: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp'
};
const TEXTO = ['txt', 'xml', 'csv', 'json', 'log'];

/** Tipo de vista según la extensión del nombre (el API suele mandar los archivos como octet-stream). */
export function tipoDeVista(nombre: string): TipoVisor {
    const ext = (nombre || '').split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') return 'pdf';
    if (IMAGENES[ext]) return 'imagen';
    if (ext === 'docx') return 'docx';
    if (TEXTO.includes(ext)) return 'texto';
    return 'otro';
}

/**
 * Vista previa de un archivo ya descargado por HttpClient (con sesión). No hace peticiones:
 * recibe el blob y lo muestra; PDF en el visor del navegador, imágenes, Word (.docx) y texto/XML.
 */
@Component({
    selector: 'app-visor-archivo-dialog',
    standalone: true,
    imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
    template: `
        <div class="flex items-center justify-between gap-2 px-4 py-2 border-b">
            <div class="font-semibold truncate" [title]="data.nombre">{{ data.nombre }}</div>
            <div class="flex items-center gap-2 shrink-0">
                <button mat-stroked-button type="button" (click)="descargar()" data-testid="visor-descargar">
                    <mat-icon class="mr-1">download</mat-icon> Descargar
                </button>
                <button mat-button type="button" mat-dialog-close>Cerrar</button>
            </div>
        </div>
        <div class="p-2 bg-gray-50 dark:bg-gray-900" data-testid="visor-contenido">
            <ng-container [ngSwitch]="tipo">
                <iframe *ngSwitchCase="'pdf'" [src]="url" class="w-full h-[78vh] border-0 bg-white" title="Vista previa del documento"></iframe>
                <div *ngSwitchCase="'imagen'" class="flex justify-center">
                    <img [src]="url" [alt]="data.nombre" class="max-w-full max-h-[78vh] object-contain" />
                </div>
                <div *ngSwitchCase="'docx'" class="max-h-[78vh] overflow-auto bg-white">
                    <div #docx></div>
                </div>
                <pre *ngSwitchCase="'texto'" class="max-h-[78vh] overflow-auto bg-white p-3 text-xs whitespace-pre-wrap break-words">{{ texto }}</pre>
                <div *ngSwitchDefault class="p-8 text-center text-secondary" data-testid="visor-sin-vista">
                    No hay vista previa para este tipo de archivo; descárgalo para verlo.
                </div>
            </ng-container>
            <div *ngIf="error" class="p-4 text-center text-red-600">{{ error }}</div>
        </div>
    `
})
export class VisorArchivoDialogComponent implements OnInit, AfterViewInit, OnDestroy {
    @ViewChild('docx') docxContainer?: ElementRef<HTMLDivElement>;

    tipo: TipoVisor = 'otro';
    url: SafeResourceUrl | null = null;
    texto = '';
    error: string | null = null;
    private urlCruda: string | null = null;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: VisorArchivoData,
        private _sanitizer: DomSanitizer,
        private _cdr: ChangeDetectorRef
    ) {}

    ngOnInit(): void {
        this.tipo = tipoDeVista(this.data?.nombre);
        const ext = (this.data?.nombre || '').split('.').pop()?.toLowerCase() || '';
        if (!this.data?.blob) {
            this.tipo = 'otro';
            return;
        }
        if (this.tipo === 'pdf' || this.tipo === 'imagen') {
            // Con el tipo correcto el navegador lo muestra en lugar de descargarlo.
            const mime = this.tipo === 'pdf' ? 'application/pdf' : IMAGENES[ext];
            this.urlCruda = URL.createObjectURL(new Blob([this.data.blob], { type: mime }));
            // URL de un blob creado aquí mismo (no viene de fuera): es seguro marcarla como recurso.
            this.url = this._sanitizer.bypassSecurityTrustResourceUrl(this.urlCruda);
        } else if (this.tipo === 'texto') {
            this.data.blob.text().then((t) => {
                this.texto = t;
                this._cdr.markForCheck();
            });
        }
    }

    ngAfterViewInit(): void {
        if (this.tipo === 'docx' && this.docxContainer) {
            renderAsync(this.data.blob, this.docxContainer.nativeElement, undefined, { renderAltChunks: false })
                .then(() => sanearVinculos(this.docxContainer!.nativeElement))
                .catch(() => {
                    this.error = 'No se pudo mostrar el documento; descárgalo para verlo.';
                    this._cdr.markForCheck();
                });
        }
    }

    descargar(): void {
        if (this.data?.onDescargar) {
            this.data.onDescargar();
            return;
        }
        const url = URL.createObjectURL(this.data.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.data.nombre;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    ngOnDestroy(): void {
        if (this.urlCruda) URL.revokeObjectURL(this.urlCruda);
    }
}

/** Abre el visor con un archivo ya descargado. */
export function abrirVisorArchivo(dialog: MatDialog, nombre: string, blob: Blob, onDescargar?: () => void) {
    return dialog.open(VisorArchivoDialogComponent, {
        data: { nombre, blob, onDescargar } as VisorArchivoData,
        width: '1000px',
        maxWidth: '95vw',
        panelClass: 'visor-archivo-panel'
    });
}
