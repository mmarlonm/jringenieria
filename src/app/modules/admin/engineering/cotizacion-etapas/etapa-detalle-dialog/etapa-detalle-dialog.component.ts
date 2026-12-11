import { ChangeDetectorRef, Component, ElementRef, Inject, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Subject, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';
import { CotizacionEtapasService } from '../cotizacion-etapas.service';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import { SubcontratacionService, SubcontratistaPersonal } from '../../subcontratacion.service';
import {
    CotizacionEtapasDetalleDto,
    CotizacionEtapaDto,
    CotizacionEtapasRevisionDto,
    CotizacionEtapasArchivoDto,
    CotizacionEtapasArchivoCasoDto,
    ESTATUS_ETAPA,
    INFORMACION,
    GuardarEtapaDto,
    CambiarEstatusDto,
    AutorizacionClienteDto
} from '../cotizacion-etapas.models';
import { EtapaConfig, obtenerEtapaConfig, ETAPAS } from '../etapas.config';
import { puedeAutorizar } from '../etapa-permisos.utils';
import { fechaLocalISO } from '../cotizacion-etapas.utils';
import { ProcesoComercialComponent } from 'app/shared/proceso-comercial/proceso-comercial.component';

export interface EtapaDetalleDialogData {
    idSeguimiento: number;
    etapa: number;
}

@Component({
    selector: 'app-etapa-detalle-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatTabsModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatButtonModule,
        MatIconModule,
        MatRadioModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatTooltipModule,
        MatProgressBarModule,
        ProcesoComercialComponent
    ],
    templateUrl: './etapa-detalle-dialog.component.html',
    styleUrls: ['./etapa-detalle-dialog.component.scss']
})
export class EtapaDetalleDialogComponent implements OnInit, OnDestroy {
    idSeguimiento: number;
    etapaNumero: number;
    etapaConfig?: EtapaConfig;
    detalle?: CotizacionEtapasDetalleDto;
    etapaActualDto?: CotizacionEtapaDto;

    form: FormGroup;
    cargando = false;
    guardando = false;
    errorMsg: string | null = null;
    huboCambios = false;

    usuariosJr: any[] = [];
    aliados: SubcontratistaPersonal[] = [];

    // Breadcrumb y visualización
    listaEtapasConfig: EtapaConfig[] = ETAPAS;
    etapaVisualizada!: number;

    // Archivos
    revisionSeleccionadaArchivos: number = 1;
    /** Pestaña visible del diálogo (0 = Datos de la Etapa). */
    pestanaActiva = 0;
    @ViewChild('queCambioInput') private _queCambioInput?: ElementRef<HTMLTextAreaElement>;
    /** Tras abrir R2, R3… se lleva al usuario a «¿Qué cambió?», que es obligatorio para guardar. */
    private _llevarAQueCambio = false;
    archivosLista: CotizacionEtapasArchivoDto[] = [];
    cargandoArchivos = false;

    // Etapas anteriores (solo consulta): archivos de todas las etapas previas del caso
    archivosAnteriores: CotizacionEtapasArchivoCasoDto[] = [];
    errorArchivosAnteriores = false;

    // Modales internos simples para autorizar / rechazar / cancelar
    modalAutorizarAbierto = false;
    etapaSiguienteSeleccionada: number | null = null;
    montoAutorizacion: number | null = null;
    observacionesAutorizacionTexto = '';

    modalRechazarAbierto = false;
    motivoRechazoTexto = '';

    modalCancelarAbierto = false;
    motivoCancelacionTexto = '';

    modalReactivarAbierto = false;
    modalEliminarAbierto = false;

    // Modal regresar a etapa anterior
    modalRegresarAbierto = false;
    etapaRegresoSeleccionada: number | null = null;
    motivoRegresoTexto = '';
    errorRegresoMsg: string | null = null;

    // Modales de autorización del cliente (Etapa 5)
    modalClienteAutorizoAbierto = false;
    clienteFecha: string = '';
    clienteReferencia: string = '';
    clienteObservaciones: string = '';

    modalClienteNoAutorizoAbierto = false;
    clienteNoAutorizoReferencia: string = '';
    clienteNoAutorizoObservaciones: string = '';
    hoyISO: string = '';

    private readonly _unsubscribeAll = new Subject<void>();

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: EtapaDetalleDialogData,
        private readonly _dialogRef: MatDialogRef<EtapaDetalleDialogComponent>,
        private readonly _fb: FormBuilder,
        private readonly _service: CotizacionEtapasService,
        private readonly _usersService: UsersService,
        private readonly _subcontratacionService: SubcontratacionService,
        private readonly _cdr: ChangeDetectorRef
    ) {
        this.idSeguimiento = data.idSeguimiento;
        this.etapaNumero = data.etapa;
        this.etapaVisualizada = data.etapa;
        this.etapaConfig = obtenerEtapaConfig(this.etapaNumero);

        this.form = this._fb.group({
            responsableUsuarioId: [null],
            esAliado: [false],
            autorizaUsuarioId: [null],
            informacionSuficiente: [null],
            fechaProgramada: [null],
            fechaElaboracion: [null],
            monto: [null],
            observacionesInformacion: ['', [Validators.maxLength(1000)]],
            queCambio: ['', [Validators.maxLength(2000)]]
        });
    }

    ngOnInit(): void {
        this.hoyISO = fechaLocalISO(new Date());
        this._cargarCatalogos();
        this.cargarDetalle();
    }

    onTipoResponsableChange(): void {
        this.form.get('responsableUsuarioId')?.setValue(null);
    }

    ngOnDestroy(): void {
        this._unsubscribeAll.next();
        this._unsubscribeAll.complete();
    }

    get usuarioActualId(): number | null {
        try {
            const info = JSON.parse(localStorage.getItem('userInformation') || '{}');
            const id = info?.usuario?.usuarioId ?? info?.usuario?.id ?? info?.idUsuario ?? info?.id;
            return id != null ? Number(id) : null;
        } catch {
            return null;
        }
    }

    /** Igual que el backend: en Ingeniería solo el rol «admin» tiene poderes de administrador («pruebas» ya no). El login guarda los roles en `roles`. */
    get esAdmin(): boolean {
        try {
            const info = JSON.parse(localStorage.getItem('userInformation') || '{}');
            const roles: unknown[] = Array.isArray(info?.roles) ? info.roles : [];
            return roles.some((r) => String(r ?? '').toLowerCase() === 'admin');
        } catch {
            return false;
        }
    }

    /** La etapa 1 recibe lo que el cliente brindó; la 2 es lo que se recabó en campo. */
    get etiquetaInformacion(): string {
        return this.etapaNumero === 2 ? 'Información recabada' : 'Información brindada por el cliente';
    }

    /** Etapas previas a la que se abrió, para consultarlas sin poder modificarlas. */
    get etapasAnteriores(): CotizacionEtapaDto[] {
        return (this.detalle?.etapas || [])
            .filter((e) => e.etapa < this.etapaNumero)
            .sort((a, b) => a.etapa - b.etapa);
    }

    tituloEtapa(numero: number): string {
        return obtenerEtapaConfig(numero)?.titulo ?? `Etapa ${numero}`;
    }

    usaInformacion(numero: number): boolean {
        return !!obtenerEtapaConfig(numero)?.usaInformacion;
    }

    usaFechaProgramada(numero: number): boolean {
        return !!obtenerEtapaConfig(numero)?.usaFechaProgramada;
    }

    etiquetaInformacionDe(numero: number): string {
        return numero === 2 ? 'Información recabada' : 'Información brindada por el cliente';
    }

    nombreEstatus(estatus: number): string {
        switch (estatus) {
            case ESTATUS_ETAPA.Pendiente: return 'Pendiente';
            case ESTATUS_ETAPA.EnProceso: return 'En proceso';
            case ESTATUS_ETAPA.Autorizada: return 'Autorizada';
            case ESTATUS_ETAPA.Rechazada: return 'Rechazada';
            case ESTATUS_ETAPA.NoAplica: return 'No aplica';
            case ESTATUS_ETAPA.AutorizadaInterna: return 'Autorizada por JR · pendiente del cliente';
            default: return '-';
        }
    }

    nombreInformacion(valor?: number | null): string {
        switch (valor) {
            case INFORMACION.Suficiente: return 'Suficiente';
            case INFORMACION.Insuficiente: return 'Insuficiente';
            case INFORMACION.NoHay: return 'No hay';
            default: return 'No especificado';
        }
    }

    /** Una etapa que se saltó no tiene nada que mostrar. */
    etapaNoAplica(etapa: CotizacionEtapaDto): boolean {
        return etapa.estatus === ESTATUS_ETAPA.NoAplica;
    }

    archivosDeEtapaAnterior(numero: number): CotizacionEtapasArchivoCasoDto[] {
        return this.archivosAnteriores.filter((a) => a.etapa === numero);
    }

    get puedeAutorizarAccion(): boolean {
        if (!this.usuarioActualId) return false;
        return puedeAutorizar(this.etapaActualDto, this.usuarioActualId, this.esAdmin);
    }

    get ultimaRevision(): CotizacionEtapasRevisionDto | undefined {
        if (!this.etapaActualDto?.revisiones?.length) return undefined;
        return [...this.etapaActualDto.revisiones].sort((a, b) => b.numero - a.numero)[0];
    }

    /** Autorizada la etapa 5 el caso ya está en Seguimiento de Proyectos. */
    get casoPasoASeguimiento(): boolean {
        return !!this.detalle?.etapas?.some((e) => e.etapa === 5 && e.estatus === ESTATUS_ETAPA.Autorizada);
    }

    get puedeReactivar(): boolean {
        return !!this.detalle?.cancelado;
    }

    /** Eliminar: solo un caso cancelado, que no pasó a Seguimiento de Proyectos, a quien lo registró o a un administrador. */
    get puedeEliminar(): boolean {
        if (!this.detalle?.cancelado || this.casoPasoASeguimiento || this.detalle?.enCambioIngenieria) return false;
        return this.esAdmin || (this.usuarioActualId != null && this.usuarioActualId === this.detalle.idUsuarioRegistro);
    }

    get esSoloLectura(): boolean {
        if (this.esModoConsulta) return true;
        if (!this.detalle || !this.etapaActualDto) return true;
        if (this.detalle.cancelado) return true;
        if (this.detalle.etapaActual !== this.etapaNumero) return true;
        if (this.etapaActualDto.estatus === ESTATUS_ETAPA.Autorizada ||
            this.etapaActualDto.estatus === ESTATUS_ETAPA.NoAplica ||
            this.etapaActualDto.estatus === ESTATUS_ETAPA.AutorizadaInterna) return true;
        return false;
    }

    get etapaActualNumero(): number {
        return this.detalle?.etapaActual || this.etapaNumero;
    }

    get esModoConsulta(): boolean {
        return !!this.detalle && this.etapaVisualizada !== this.detalle.etapaActual;
    }

    get estaEnEjecucionOCambio(): boolean {
        return this.casoPasoASeguimiento || !!this.detalle?.enCambioIngenieria;
    }

    get puedeRegresarEtapa(): boolean {
        if (!this.detalle || this.detalle.cancelado) return false;
        if (this.esModoConsulta) return false;
        const actual = this.detalle.etapaActual;
        if (actual <= 1) return false;
        return this.puedeAutorizarAccion;
    }

    get etapasParaRegresar(): EtapaConfig[] {
        const actual = this.detalle?.etapaActual || 1;
        return ETAPAS.filter((e) => e.numero < actual);
    }

    get motivoValido(): boolean {
        const m = (this.motivoRegresoTexto || '').trim();
        return m.length >= 10 && m.length <= 1000;
    }

    get etapa5PendienteDelCliente(): boolean {
        return this.etapaNumero === 5 &&
            this.detalle?.etapaActual === 5 &&
            this.etapaActualDto?.estatus === ESTATUS_ETAPA.AutorizadaInterna &&
            !this.detalle?.cancelado;
    }

    get puedeRegistrarCliente(): boolean {
        if (!this.etapa5PendienteDelCliente) return false;
        if (this.esAdmin) return true;
        if (this.usuarioActualId == null) return false;
        if (this.etapaActualDto?.autorizaUsuarioId === this.usuarioActualId) return true;
        const ult = this.ultimaRevision;
        if (ult?.elaboradoPorUsuarioId === this.usuarioActualId) return true;
        return false;
    }

    /**
     * La revisión de la etapa 5 fue autorizada por JR: pendiente del cliente (6) o ya con respuesta del cliente.
     * No basta con que tenga FechaAutorizacion: el API también la guarda cuando el autorizador RECHAZA.
     */
    revisionAutorizadaPorJr(rev: CotizacionEtapasRevisionDto): boolean {
        if (this.etapaNumero !== 5) return false;
        return rev.resultado === ESTATUS_ETAPA.AutorizadaInterna
            || rev.resultado === ESTATUS_ETAPA.Autorizada
            || !!rev.clienteResultado;
    }

    get puedeSubirArchivoActual(): boolean {
        if (this.etapa5PendienteDelCliente) {
            return this.puedeRegistrarCliente && this.revisionSeleccionadaArchivos === this.ultimaRevision?.numero;
        }
        // Donde se puede borrar se puede volver a subir: R2 sigue abierta aunque ya exista R3 (antes se borraba y no había cómo reponerlo)
        return !this.revisionActualEstaCongelada() && this.puedeOperarAcciones;
    }

    get puedeEliminarArchivoActual(): boolean {
        const rev = this.etapaActualDto?.revisiones?.find((r) => r.numero === this.revisionSeleccionadaArchivos);
        if (rev?.resultado === ESTATUS_ETAPA.AutorizadaInterna || this.etapa5PendienteDelCliente) return false;
        return !this.revisionActualEstaCongelada() && this.puedeOperarAcciones;
    }

    get ultimaRevisionRechazada(): boolean {
        const ult = this.ultimaRevision;
        return !!ult && ult.resultado === ESTATUS_ETAPA.Rechazada;
    }

    get puedeOperarAcciones(): boolean {
        return !this.esSoloLectura && !this.ultimaRevisionRechazada;
    }

    /** Quien registró el caso, quien levantó su requerimiento (el caso queda a nombre de quien lo aprobó) o un admin. Misma regla que el API. */
    get puedeCambiarAutorizador(): boolean {
        if (this.esSoloLectura) return false;
        if (this.esAdmin) return true;
        if (this.usuarioActualId == null || !this.detalle) return false;
        return this.usuarioActualId === this.detalle.idUsuarioRegistro
            || this.usuarioActualId === this.detalle.idUsuarioCreadorRequerimiento;
    }

    /**
     * Abrir a mano la revisión siguiente (R2, R3…) desde «Archivos y evidencias» para subir ahí las versiones nuevas,
     * en cualquier estatus de la etapa actual salvo ya autorizada (el caso avanzó: se usa «Regresar»). Misma regla que el API.
     */
    get puedeAbrirRevision(): boolean {
        if (!this.detalle || !this.etapaActualDto || this.detalle.cancelado || this.esModoConsulta) return false;
        if (this.detalle.etapaActual !== this.etapaNumero) return false;
        const ult = this.ultimaRevision;
        if (!ult) return false;
        return this.etapaActualDto.estatus !== ESTATUS_ETAPA.Autorizada
            && this.etapaActualDto.estatus !== ESTATUS_ETAPA.NoAplica
            && ult.resultado !== ESTATUS_ETAPA.Autorizada;
    }

    /** Abrir otra revisión reinicia la autorización si la vigente estaba enviada, rechazada o autorizada por JR. */
    private get abrirReiniciaAutorizacion(): boolean {
        const ult = this.ultimaRevision;
        return !!ult && (!!ult.enviadaAutorizarFecha
            || ult.resultado === ESTATUS_ETAPA.AutorizadaInterna
            || this.etapaActualDto?.estatus === ESTATUS_ETAPA.AutorizadaInterna);
    }

    get siguienteRevision(): number {
        return (this.ultimaRevision?.numero ?? 0) + 1;
    }

    async abrirNuevaRevision(): Promise<void> {
        if (this.guardando || !this.puedeAbrirRevision) return;
        const actual = this.ultimaRevision?.numero ?? 1;
        const r = await Swal.fire({
            icon: 'question',
            title: `¿Abrir la revisión R${this.siguienteRevision}?`,
            text: `Las versiones nuevas de los archivos se suben en R${this.siguienteRevision}; R${actual} conserva los suyos.`
                + (this.abrirReiniciaAutorizacion ? ` La autorización de R${actual} se reinicia: habrá que enviar R${this.siguienteRevision} a autorizar de nuevo.` : ''),
            showCancelButton: true,
            confirmButtonText: `Abrir R${this.siguienteRevision}`,
            cancelButtonText: 'Cancelar'
        });
        if (!r.isConfirmed) return;
        this.iniciarRevision();
    }

    puedeIniciarRevision(): boolean {
        if (this.esSoloLectura) return false;
        return this.ultimaRevisionRechazada;
    }

    /** Desde R2 hay que decir qué cambió (en el formulario o ya guardado) antes de guardar o autorizar. */
    get faltaQueCambio(): boolean {
        const ult = this.ultimaRevision;
        if (!ult || ult.numero < 2 || ult.queCambio) return false;
        const texto = this.form.get('queCambio')?.value;
        return !texto || !String(texto).trim();
    }

    puedeGuardarRevision(): boolean {
        if (this.esSoloLectura || this.ultimaRevisionRechazada) return false;
        if (this.form.invalid) return false;
        return !this.faltaQueCambio;
    }

    /** Por qué «Guardar Cambios» / «Autorizar» están en gris; null si se puede guardar o los botones no se muestran. */
    get motivoNoGuardar(): string | null {
        if (!this.puedeOperarAcciones || this.puedeGuardarRevision()) return null;
        if (this.faltaQueCambio) return `Falta llenar «¿Qué cambió?» de R${this.ultimaRevision!.numero} en Datos de la Etapa`;
        if (this.form.invalid) return 'Revisa los campos marcados en Datos de la Etapa';
        return null;
    }

    /** Lleva a la pestaña Datos de la Etapa y pone el cursor en «¿Qué cambió?» (si está a la vista). */
    irAQueCambio(intentos = 5): void {
        this.pestanaActiva = 0;
        setTimeout(() => {
            // La pestaña pinta su contenido (y el campo, que aparece hasta que hay R2) y termina su transición
            // un momento después; mientras tanto el navegador ignora el foco: se reintenta hasta que quede
            this._cdr.detectChanges();
            const campo = this._queCambioInput?.nativeElement;
            campo?.focus();
            if (campo && document.activeElement === campo) return;
            if (intentos > 1) this.irAQueCambio(intentos - 1);
        }, intentos === 5 ? 250 : 100);
    }

    private _cargarCatalogos(): void {
        this._usersService.getUsers()
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (res) => (this.usuariosJr = res || []),
                error: (err) => console.error(err)
            });

        this._subcontratacionService.getPersonal()
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (res) => (this.aliados = (res || []).filter((p) => p.activo !== false)),
                error: (err) => console.error(err)
            });
    }

    cargarDetalle(): void {
        this.cargando = true;
        this.errorMsg = null;

        this._service.obtener(this.idSeguimiento)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (det) => {
                    this.cargando = false;
                    this.detalle = det;
                    if (!this.etapaVisualizada) {
                        this.etapaVisualizada = this.etapaNumero;
                    }
                    this.etapaActualDto = det.etapas?.find((e) => e.etapa === this.etapaVisualizada);

                    if (this.etapaNumero > 1) {
                        this._cargarArchivosAnteriores();
                    }

                    if (this.etapaActualDto) {
                        this._patchValores();
                        this.cargarArchivos();
                    }
                    if (this._llevarAQueCambio) {
                        this._llevarAQueCambio = false;
                        this.irAQueCambio();
                    }
                },
                error: (err) => {
                    this.cargando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al obtener detalle del caso.';
                }
            });
    }

    private _patchValores(): void {
        if (!this.etapaActualDto) return;
        const esAliado = !!this.etapaActualDto.esAliado;
        const respId = esAliado
            ? (this.etapaActualDto.responsableAliadoId ?? null)
            : (this.etapaActualDto.responsableUsuarioId ?? null);

        const ult = this.ultimaRevision;

        this.form.patchValue({
            responsableUsuarioId: respId,
            esAliado: esAliado,
            autorizaUsuarioId: this.etapaActualDto.autorizaUsuarioId ?? null,
            informacionSuficiente: this.etapaActualDto.informacionSuficiente ?? null,
            fechaProgramada: this.etapaActualDto.fechaProgramada ? new Date(this.etapaActualDto.fechaProgramada) : null,
            fechaElaboracion: ult?.fechaElaboracion ? new Date(ult.fechaElaboracion) : null,
            monto: ult?.monto ?? null,
            observacionesInformacion: this.etapaActualDto.observacionesInformacion ?? '',
            queCambio: ''
        }, { emitEvent: false });

        if (this.esSoloLectura) {
            this.form.disable({ emitEvent: false });
        } else {
            this.form.enable({ emitEvent: false });
            if (!this.puedeCambiarAutorizador) {
                this.form.get('autorizaUsuarioId')?.disable({ emitEvent: false });
            }
        }

        if (ult) {
            this.revisionSeleccionadaArchivos = ult.numero;
        }
    }

    guardar(): void {
        if (this.guardando || !this.puedeGuardarRevision()) return;

        this.guardando = true;
        this.errorMsg = null;

        const val = this.form.getRawValue();
        const dto: GuardarEtapaDto = {
            responsableUsuarioId: !val.esAliado ? val.responsableUsuarioId : null,
            responsableAliadoId: val.esAliado ? val.responsableUsuarioId : null,
            esAliado: !!val.esAliado,
            autorizaUsuarioId: val.autorizaUsuarioId,
            informacionSuficiente: this.etapaConfig?.usaInformacion ? val.informacionSuficiente : null,
            observacionesInformacion: val.observacionesInformacion?.trim() || null,
            fechaProgramada: (this.etapaConfig?.usaFechaProgramada && val.fechaProgramada)
                ? new Date(val.fechaProgramada).toISOString()
                : null,
            fechaElaboracion: (this.etapaNumero >= 3 && this.etapaNumero <= 5 && val.fechaElaboracion)
                ? new Date(val.fechaElaboracion).toISOString()
                : null,
            monto: this.etapaConfig?.usaMonto ? val.monto : null,
            queCambio: val.queCambio?.trim() || null
        };

        this._service.guardar(this.idSeguimiento, this.etapaNumero, dto)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al guardar los cambios.';
                }
            });
    }

    // --- ACCIONES DE ESTATUS ---
    enviarAutorizacion(): void {
        if (this.guardando || !this.etapaActualDto?.autorizaUsuarioId || this.form.dirty) return;
        this.guardando = true;
        this.errorMsg = null;

        this._service.enviarAutorizacion(this.idSeguimiento, this.etapaNumero)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al enviar a autorizar.';
                }
            });
    }

    ponerEnProceso(): void {
        if (this.guardando) return;
        this.guardando = true;
        this.errorMsg = null;
        this._service.cambiarEstatus(this.idSeguimiento, this.etapaNumero, {
            estatus: ESTATUS_ETAPA.EnProceso
        })
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al poner etapa en proceso.';
                }
            });
    }

    abrirModalAutorizar(): void {
        this.errorMsg = null;
        const siguientes = this.etapaConfig?.siguientes || [];
        this.etapaSiguienteSeleccionada = siguientes.length > 0 ? siguientes[0] : null;
        this.montoAutorizacion = this.form.get('monto')?.value || null;
        this.observacionesAutorizacionTexto = '';
        this.modalAutorizarAbierto = true;
    }

    confirmarAutorizar(): void {
        if (this.guardando) return;
        this.guardando = true;
        this.errorMsg = null;

        const dto: CambiarEstatusDto = {
            estatus: ESTATUS_ETAPA.Autorizada,
            observaciones: this.observacionesAutorizacionTexto.trim() || null,
            etapaSiguiente: (this.etapaConfig?.siguientes || []).length > 0 ? this.etapaSiguienteSeleccionada : null,
            montoTotalEstimado: this.etapaConfig?.usaMonto ? this.montoAutorizacion : undefined
        };

        this._service.cambiarEstatus(this.idSeguimiento, this.etapaNumero, dto)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalAutorizarAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al autorizar la etapa.';
                }
            });
    }

    abrirModalRechazar(): void {
        this.errorMsg = null;
        this.motivoRechazoTexto = '';
        this.modalRechazarAbierto = true;
    }

    confirmarRechazar(): void {
        if (this.guardando || !this.motivoRechazoTexto.trim()) return;

        this.guardando = true;
        this.errorMsg = null;

        const dto: CambiarEstatusDto = {
            estatus: ESTATUS_ETAPA.Rechazada,
            observaciones: this.motivoRechazoTexto.trim()
        };

        this._service.cambiarEstatus(this.idSeguimiento, this.etapaNumero, dto)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalRechazarAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al rechazar la etapa.';
                }
            });
    }

    abrirModalClienteAutorizo(): void {
        this.errorMsg = null;
        this.clienteFecha = fechaLocalISO(new Date());
        this.clienteReferencia = '';
        this.clienteObservaciones = '';
        this.modalClienteAutorizoAbierto = true;
    }

    confirmarClienteAutorizo(): void {
        if (this.guardando) return;
        this.errorMsg = null;

        if (!this.clienteFecha) {
            this.errorMsg = 'La fecha de autorización es obligatoria.';
            return;
        }

        const hoy = fechaLocalISO(new Date());
        if (this.clienteFecha > hoy) {
            this.errorMsg = 'La fecha de autorización no puede ser futura.';
            return;
        }

        this.guardando = true;
        const dto: AutorizacionClienteDto = {
            resultado: 3,
            fecha: this.clienteFecha,
            referencia: this.clienteReferencia?.trim() || null,
            observaciones: this.clienteObservaciones?.trim() || null
        };

        this._service.autorizacionCliente(this.idSeguimiento, dto)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalClienteAutorizoAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al registrar la autorización del cliente.';
                }
            });
    }

    abrirModalClienteNoAutorizo(): void {
        this.errorMsg = null;
        this.clienteNoAutorizoReferencia = '';
        this.clienteNoAutorizoObservaciones = '';
        this.modalClienteNoAutorizoAbierto = true;
    }

    confirmarClienteNoAutorizo(): void {
        if (this.guardando) return;
        this.errorMsg = null;

        const obs = this.clienteNoAutorizoObservaciones?.trim();
        if (!obs) {
            this.errorMsg = 'Las observaciones son obligatorias al registrar que no autorizó.';
            return;
        }

        this.guardando = true;
        const dto: AutorizacionClienteDto = {
            resultado: 4,
            fecha: null,
            referencia: this.clienteNoAutorizoReferencia?.trim() || null,
            observaciones: obs
        };

        this._service.autorizacionCliente(this.idSeguimiento, dto)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalClienteNoAutorizoAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al registrar la no autorización del cliente.';
                }
            });
    }

    iniciarRevision(): void {
        if (this.guardando) return;
        this.guardando = true;
        this.errorMsg = null;

        this._service.iniciarRevision(this.idSeguimiento, this.etapaNumero)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this._llevarAQueCambio = true;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al iniciar nueva revisión.';
                }
            });
    }

    abrirModalCancelar(): void {
        this.errorMsg = null;
        this.motivoCancelacionTexto = '';
        this.modalCancelarAbierto = true;
    }

    confirmarCancelar(): void {
        if (this.guardando || !this.motivoCancelacionTexto.trim()) return;

        this.guardando = true;
        this.errorMsg = null;

        this._service.cancelar(this.idSeguimiento, this.motivoCancelacionTexto.trim())
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalCancelarAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al cancelar el caso.';
                }
            });
    }

    abrirModalReactivar(): void {
        this.errorMsg = null;
        this.modalReactivarAbierto = true;
    }

    confirmarReactivar(): void {
        if (this.guardando) return;
        this.guardando = true;
        this.errorMsg = null;

        this._service.reactivar(this.idSeguimiento)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalReactivarAbierto = false;
                    this.cargarDetalle();
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al reactivar el caso.';
                }
            });
    }

    abrirModalEliminar(): void {
        this.errorMsg = null;
        this.modalEliminarAbierto = true;
    }

    confirmarEliminar(): void {
        if (this.guardando) return;
        this.guardando = true;
        this.errorMsg = null;

        this._service.eliminar(this.idSeguimiento)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.guardando = false;
                    this._dialogRef.close(true);
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al eliminar el caso.';
                }
            });
    }

    // --- BREADCRUMB Y VISTA DE CONSULTA ---
    seleccionarEtapaBreadcrumb(numero: number): void {
        if (this.esEtapaFutura(numero)) return;
        if (numero === this.etapaVisualizada) return;

        this.etapaVisualizada = numero;
        this.etapaNumero = numero;
        this.etapaConfig = obtenerEtapaConfig(numero);
        this.etapaActualDto = this.detalle?.etapas?.find((e) => e.etapa === numero);
        this._patchValores();
        this.cargarArchivos();
    }

    volverAEtapaActual(): void {
        if (!this.detalle) return;
        this.seleccionarEtapaBreadcrumb(this.detalle.etapaActual);
    }

    esEtapaHecha(numero: number): boolean {
        const actual = this.detalle?.etapaActual || 1;
        if (numero < actual) {
            const e = this.detalle?.etapas?.find((x) => x.etapa === numero);
            return e?.estatus === ESTATUS_ETAPA.Autorizada || e?.estatus === ESTATUS_ETAPA.NoAplica;
        }
        return false;
    }

    esEtapaAnterior(numero: number): boolean {
        const actual = this.detalle?.etapaActual || 1;
        return numero < actual;
    }

    esEtapaFutura(numero: number): boolean {
        const actual = this.detalle?.etapaActual || 1;
        return numero > actual;
    }

    // --- REGRESAR A ETAPA ANTERIOR ---
    abrirModalRegresar(): void {
        this.errorRegresoMsg = null;
        this.motivoRegresoTexto = '';
        const previas = this.etapasParaRegresar;
        this.etapaRegresoSeleccionada = previas.length > 0 ? previas[previas.length - 1].numero : null;
        this.modalRegresarAbierto = true;
    }

    cerrarModalRegresar(): void {
        this.modalRegresarAbierto = false;
        this.errorRegresoMsg = null;
        this.motivoRegresoTexto = '';
    }

    confirmarRegresar(): void {
        if (!this.etapaRegresoSeleccionada || !this.motivoValido || this.guardando) return;
        this.guardando = true;
        this.errorRegresoMsg = null;

        this._service
            .regresar(this.idSeguimiento, this.etapaRegresoSeleccionada, this.motivoRegresoTexto.trim())
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (nuevoDetalle) => {
                    this.guardando = false;
                    this.huboCambios = true;
                    this.modalRegresarAbierto = false;
                    this.motivoRegresoTexto = '';
                    this.etapaRegresoSeleccionada = null;
                    if (nuevoDetalle) {
                        this.detalle = nuevoDetalle;
                        this.etapaNumero = nuevoDetalle.etapaActual;
                        this.etapaVisualizada = nuevoDetalle.etapaActual;
                        this.etapaConfig = obtenerEtapaConfig(nuevoDetalle.etapaActual);
                        this.etapaActualDto = nuevoDetalle.etapas?.find((e) => e.etapa === nuevoDetalle.etapaActual);
                        this._patchValores();
                        this.cargarArchivos();
                    } else {
                        this.cargarDetalle();
                    }
                },
                error: (err) => {
                    this.guardando = false;
                    this.errorRegresoMsg = err?.error?.mensaje || 'Error al regresar a la etapa anterior.';
                }
            });
    }

    // --- ARCHIVOS ---
    cambiarRevisionArchivos(numero: number): void {
        this.revisionSeleccionadaArchivos = numero;
        this.cargarArchivos();
    }

    cargarArchivos(): void {
        this.cargandoArchivos = true;
        this._service.archivos(this.idSeguimiento, this.etapaNumero, this.revisionSeleccionadaArchivos)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (archivos) => {
                    this.cargandoArchivos = false;
                    this.archivosLista = archivos || [];
                },
                error: (err) => {
                    this.cargandoArchivos = false;
                    console.error('Error cargando archivos', err);
                }
            });
    }

    archivosParaSubir: {
        file: File;
        nombre: string;
        observacion: string;
        esResubida: boolean;
        versionSiguiente: number;
    }[] = [];
    modalSubirArchivosAbierto: boolean = false;
    errorSubidaMsg: string | null = null;

    onArchivosSeleccionados(event: any): void {
        const files: FileList = event.target?.files;
        if (!files || files.length === 0) return;

        this.archivosParaSubir = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const existente = this.archivosLista.find(
                (a) => a.nombreArchivo.toLowerCase() === file.name.toLowerCase()
            );
            const esResubida = !!existente;
            const versionSiguiente = esResubida ? (existente.version || 1) + 1 : 1;
            this.archivosParaSubir.push({
                file,
                nombre: file.name,
                observacion: '',
                esResubida,
                versionSiguiente
            });
        }
        if (event.target) event.target.value = '';
        this.errorSubidaMsg = null;
        this.modalSubirArchivosAbierto = true;
    }

    cancelarSubida(): void {
        this.modalSubirArchivosAbierto = false;
        this.archivosParaSubir = [];
        this.errorSubidaMsg = null;
    }

    confirmarSubida(): void {
        if (this.archivosParaSubir.length === 0) return;

        for (const item of this.archivosParaSubir) {
            if (item.observacion && item.observacion.length > 1000) {
                this.errorSubidaMsg = 'La observación admite hasta 1000 caracteres.';
                return;
            }
        }

        const files = this.archivosParaSubir.map((x) => x.file);
        const observaciones = this.archivosParaSubir.map((x) => x.observacion.trim());

        this.cargandoArchivos = true;
        this.errorSubidaMsg = null;
        this._service
            .subirArchivos(this.idSeguimiento, this.etapaNumero, this.revisionSeleccionadaArchivos, files, observaciones)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.cargandoArchivos = false;
                    this.modalSubirArchivosAbierto = false;
                    this.archivosParaSubir = [];
                    this.cargarArchivos();
                },
                error: (err) => {
                    this.cargandoArchivos = false;
                    this.errorSubidaMsg = err?.error?.mensaje || 'Error al subir archivos.';
                }
            });
    }

    private _cargarArchivosAnteriores(): void {
        this.errorArchivosAnteriores = false;
        this._service.archivosDelCaso(this.idSeguimiento)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (archivos) => {
                    this.archivosAnteriores = (archivos || []).filter((a) => a.etapa < this.etapaNumero);
                },
                error: (err) => {
                    this.errorArchivosAnteriores = true;
                    console.error('Error cargando archivos de etapas anteriores', err);
                }
            });
    }

    descargarArchivo(nombre: string, version?: number): void {
        this._descargar(this.etapaNumero, this.revisionSeleccionadaArchivos, nombre, version);
    }

    descargarArchivoAnterior(archivo: CotizacionEtapasArchivoCasoDto): void {
        this._descargar(archivo.etapa, archivo.revision, archivo.nombreArchivo, archivo.version);
    }

    private _descargar(etapa: number, revision: number, nombre: string, version?: number): void {
        const peticion = version != null
            ? this._service.descargarArchivo(this.idSeguimiento, etapa, revision, nombre, version)
            : this._service.descargarArchivo(this.idSeguimiento, etapa, revision, nombre);
        peticion
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (blob) => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = nombre;
                    a.click();
                    window.URL.revokeObjectURL(url);
                },
                error: (err) => console.error('Error al descargar archivo', err)
            });
    }

    eliminarArchivo(nombre: string): void {
        if (!confirm(`¿Eliminar el archivo "${nombre}"?`)) return;

        this.cargandoArchivos = true;
        this._service.eliminarArchivo(this.idSeguimiento, this.etapaNumero, this.revisionSeleccionadaArchivos, nombre)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => this.cargarArchivos(),
                error: (err) => {
                    this.cargandoArchivos = false;
                    this.errorMsg = err?.error?.mensaje || 'Error al eliminar archivo.';
                }
            });
    }

    /** Revisión de solo consulta para archivos: autorizada, autorizada por JR, rechazada (quedó como historial) o histórica. */
    revisionActualEstaCongelada(): boolean {
        const rev = this.etapaActualDto?.revisiones?.find((r) => r.numero === this.revisionSeleccionadaArchivos);
        return !rev || rev.resultado === ESTATUS_ETAPA.Autorizada || rev.resultado === ESTATUS_ETAPA.AutorizadaInterna
            || rev.resultado === ESTATUS_ETAPA.Rechazada || rev.historica;
    }

    cerrar(): void {
        this._dialogRef.close(this.huboCambios);
    }
}
