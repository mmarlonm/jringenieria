import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import {
    CatalogoProspectoDetalle,
    CatalogoProspectosCatalogos,
    CatalogoProspectosService
} from '../catalogo-prospectos.service';
import { estadoAlarma, mensajeDeError } from '../catalogo-prospectos.utils';
import { ProspectoFormDialogComponent } from '../dialogs/prospecto-form-dialog.component';
import { ProspectoSeguimientoDialogComponent } from '../dialogs/prospecto-seguimiento-dialog.component';
import { ProspectoConvertirDialogComponent } from '../dialogs/prospecto-convertir-dialog.component';

@Component({
    selector: 'app-catalogo-prospecto-detalle',
    standalone: true,
    imports: [CommonModule, RouterLink, MatButtonModule, MatIconModule],
    templateUrl: './catalogo-prospecto-detalle.component.html'
})
export class CatalogoProspectoDetalleComponent implements OnInit {
    prospecto: CatalogoProspectoDetalle | null = null;
    catalogos: CatalogoProspectosCatalogos = { origenes: [], unidadesNegocio: [], medios: [], estatus: [], diasEntreSeguimientos: 30 };
    cargando = true;
    error = '';
    accionEnCurso = false;

    constructor(
        private servicio: CatalogoProspectosService,
        private route: ActivatedRoute,
        private router: Router,
        private dialog: MatDialog,
        private cdr: ChangeDetectorRef
    ) {}

    get alarma() {
        return this.prospecto ? estadoAlarma(this.prospecto) : null;
    }

    get esActivo(): boolean {
        return this.prospecto?.estatus === 'Activo';
    }

    ngOnInit(): void {
        this.servicio.catalogos().subscribe({ next: (c) => { this.catalogos = c; this.cdr.markForCheck(); } });
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (!id) {
            this.cargando = false;
            this.error = 'Prospecto no válido.';
            return;
        }
        this.cargar(id);
    }

    cargar(id: number): void {
        this.cargando = true;
        this.servicio.obtener(id).subscribe({
            next: (p) => { this.prospecto = p; this.cargando = false; this.error = ''; this.cdr.markForCheck(); },
            error: (err) => {
                this.cargando = false;
                this.error = err?.status === 404 ? 'No se encontró el prospecto.' : mensajeDeError(err, 'No se pudo cargar el prospecto.');
                this.cdr.markForCheck();
            }
        });
    }

    private aplicar(p: CatalogoProspectoDetalle): void {
        this.prospecto = p;
        this.cdr.markForCheck();
    }

    editar(): void {
        if (!this.prospecto) return;
        this.dialog.open(ProspectoFormDialogComponent, {
            width: '720px', maxWidth: '95vw', data: { prospecto: this.prospecto, catalogos: this.catalogos }
        }).afterClosed().subscribe((p) => { if (p) this.aplicar(p); });
    }

    registrarSeguimiento(): void {
        if (!this.prospecto) return;
        this.dialog.open(ProspectoSeguimientoDialogComponent, {
            width: '640px', maxWidth: '95vw', data: { prospecto: this.prospecto, catalogos: this.catalogos }
        }).afterClosed().subscribe((p) => {
            if (!p) return;
            this.aplicar(p);
            Swal.fire({ icon: 'success', title: 'Seguimiento registrado', text: `Próximo seguimiento: ${new Date(p.proximoSeguimiento).toLocaleDateString('es-MX')}.`, timer: 2200, showConfirmButton: false });
        });
    }

    convertir(): void {
        if (!this.prospecto) return;
        this.dialog.open(ProspectoConvertirDialogComponent, {
            width: '560px', maxWidth: '95vw', data: { prospecto: this.prospecto }
        }).afterClosed().subscribe((r) => {
            if (!r) return;
            this.cargar(this.prospecto!.id);
            Swal.fire({ icon: 'success', title: r.yaExistia ? 'Ya estaba convertido' : 'Convertido a Lead', text: r.mensaje, confirmButtonText: 'Entendido' });
        });
    }

    async descartar(): Promise<void> {
        if (!this.prospecto) return;
        const r = await Swal.fire({
            title: 'Descartar prospecto',
            text: 'Deja de aparecer en alarmas. El historial se conserva y puedes reactivarlo después.',
            input: 'textarea',
            inputLabel: 'Motivo del descarte',
            inputAttributes: { maxlength: '500' },
            showCancelButton: true,
            confirmButtonText: 'Descartar',
            cancelButtonText: 'Cancelar',
            inputValidator: (v) => (v && v.trim() ? null : 'Indica el motivo')
        });
        if (!r.isConfirmed) return;
        this.ejecutar(this.servicio.descartar(this.prospecto.id, r.value.trim()), 'No se pudo descartar el prospecto.');
    }

    async reactivar(): Promise<void> {
        if (!this.prospecto) return;
        const r = await Swal.fire({
            title: 'Reactivar prospecto',
            text: 'Vuelve a la lista de seguimiento. Si su fecha ya pasó, la alarma quedará encendida.',
            showCancelButton: true, confirmButtonText: 'Reactivar', cancelButtonText: 'Cancelar'
        });
        if (!r.isConfirmed) return;
        this.ejecutar(this.servicio.reactivar(this.prospecto.id), 'No se pudo reactivar el prospecto.');
    }

    private ejecutar(llamada: ReturnType<CatalogoProspectosService['descartar']>, fallo: string): void {
        this.accionEnCurso = true;
        llamada.subscribe({
            next: (p) => { this.accionEnCurso = false; this.aplicar(p); },
            error: (err) => {
                this.accionEnCurso = false;
                Swal.fire({ icon: 'error', title: 'No se pudo', text: mensajeDeError(err, fallo) });
                this.cdr.markForCheck();
            }
        });
    }

    verLeads(): void {
        this.router.navigate(['/crm/leads']);
    }
}
