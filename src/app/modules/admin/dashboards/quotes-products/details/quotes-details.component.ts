import { Component, OnInit, LOCALE_ID } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { ProcesoComercialComponent } from "app/shared/proceso-comercial/proceso-comercial.component";
import { QuotesService } from "../quotes-products.service";
import { PedidosService } from "app/modules/admin/crm/pedidos/pedidos.service";
import { CotizacionPedidoInfo } from "../quotes-products.types";
import {
  FormBuilder,
  FormGroup,
  FormArray,
  Validators,
  ReactiveFormsModule,
  FormsModule,
  FormControl,
} from "@angular/forms";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatNativeDateModule } from "@angular/material/core";
import { ChatNotificationService } from "app/shared/components/chat-notification/chat-notification.service";
import { CommonModule } from "@angular/common";
import { CurrencyMaskPipe } from "../../../../../pipes/currency-mask.pipe";
import { ClientsService } from "../../../catalogs/clients/clients.service";
import { ProspectosService } from "../../prospects/prospects.services";
import { debounceTime } from "rxjs";
import { NgxMatSelectSearchModule } from "ngx-mat-select-search";
import { registerLocaleData } from "@angular/common";
import localeEs from "@angular/common/locales/es";

registerLocaleData(localeEs);
import { MAT_DATE_LOCALE } from "@angular/material/core";
import { ChangeDetectorRef } from "@angular/core";
import { MatTabsModule } from "@angular/material/tabs";
import { MatIconModule } from "@angular/material/icon";
import { MatDialog } from "@angular/material/dialog";
import { ProjectService } from "../../project/project.service";
import { AddClientComponent } from "../add-client/add-client.component";
import { QuotePdfDialogComponent } from "../quote-pdf-dialog/quote-pdf-dialog.component";
import { MatSlideToggle } from "@angular/material/slide-toggle";
import { MatTooltipModule } from "@angular/material/tooltip";
import { CondicionesSgcComponent } from "../sgc/condiciones-sgc/condiciones-sgc.component";
import { PartidasSgcComponent } from "../sgc/partidas-sgc/partidas-sgc.component";
import { AlcanceSgcComponent } from "../sgc/alcance-sgc/alcance-sgc.component";
import { EtapaChipComponent } from "../sgc/etapa-chip/etapa-chip.component";
import { EstatusChipComponent } from "../sgc/estatus-chip/estatus-chip.component";
import { VersionesSgcComponent } from "../sgc/versiones-sgc/versiones-sgc.component";
import { SeguimientoSgcComponent } from "../sgc/seguimiento-sgc/seguimiento-sgc.component";
import { RechazoDialogComponent, RechazoDialogResultado } from "../sgc/rechazo-dialog/rechazo-dialog.component";
import { CierreDialogComponent, CierreDialogResultado, MOTIVOS_CIERRE_DEFECTO, TIPOS_EVIDENCIA_DEFECTO } from "../sgc/cierre-dialog/cierre-dialog.component";
import Swal from 'sweetalert2';
import {
  AccionesSgc,
  CatalogoItem,
  CatalogosSgc,
  CotizacionSgcCabecera,
  CotizacionSgcDatos,
  CotizacionSgcVista,
  GuardarCotizacionSgc,
  PartidaSgc,
  RequerimientoResumen,
  ResumenSeguimiento,
  RevisionSgc,
  TotalesSgc,
  ProspectoCotizacion,
  EstatusCotizacionSimple
} from "../quotes-products.types";
import { totalesSgc } from "../sgc/cotizacion-sgc.utils";
import { mapearEtapaAEstatus } from "../list/quotes-sgc-merge";

@Component({
  selector: "app-quotes-details",
  templateUrl: "./quotes-details.component.html",
  styleUrls: ["./quotes-details.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatDatepickerModule,
    MatNativeDateModule,
    CurrencyMaskPipe,
    NgxMatSelectSearchModule,
    MatTabsModule,
    MatIconModule,
    MatSlideToggle,
    MatTooltipModule,
    CondicionesSgcComponent,
    PartidasSgcComponent,
    AlcanceSgcComponent,
    EtapaChipComponent,
    EstatusChipComponent,
    VersionesSgcComponent,
    SeguimientoSgcComponent,
    ProcesoComercialComponent,
  ],
  providers: [
    { provide: LOCALE_ID, useValue: "es-ES" }, // Idioma general Angular
    { provide: MAT_DATE_LOCALE, useValue: "es-ES" }, // Idioma para Angular Material (como el Datepicker)
  ],
})
export class QuoteDetailsComponent implements OnInit {
  quotesForm: FormGroup;
  unidadesDeNegocio: any[] = [];
  quotesId: number | null = null;
  folioContpaq: string | null = null;
  /** Cambia cada vez que se cargan los datos SGC: hace que el panel del proceso vuelva a consultar. */
  procesoRefresco = 0;

  clienteFiltro = new FormControl("");
  filteredClients: any[] = [];
  clients: any[] = [];

  prospectFiltro = new FormControl("");
  filteredProspects: any[] = [];
  prospects: any[] = [];
  cotizacionFile: File | null = null;
  files: any[] = [];
  selectedClienteId: number | null = null;

  // Totales
  subtotal = 0;
  iva = 0;
  total = 0;

  cotizacion: any;

  // Propiedades SGC (SGC-PRO-COM-03)
  sgcForm: FormGroup;
  selectedTabIndex: number = 0;
  catalogos: CatalogosSgc | null = null;
  catalogoError: boolean = false;
  faltantes: string[] = [];
  erroresGuardado: string[] = [];
  guardando: boolean = false;
  folio: string | null = null;
  version: number | null = null;
  etapa: string = 'Borrador';
  acciones: AccionesSgc = {
    editar: true,
    enviarRevision: false,
    volverBorrador: false,
    revisar: [],
    emitir: false,
    nuevaVersion: false,
  };
  revisionesVigentes: RevisionSgc[] = [];
  revisionesRequeridas: string[] = [];
  soloLectura: boolean = false;
  /** Evita dobles clics mientras el API responde un cambio de estatus. */
  cambiandoEstatus: boolean = false;
  iniciandoProceso: boolean = false;

  /** Los 4 estatus de la cotización (el catálogo viejo de «Pendiente/Completada…» ya no se usa aquí). */
  readonly opcionesEstatus: { codigo: EstatusCotizacionSimple; nombre: string }[] = [
    { codigo: 'EnProceso', nombre: 'En proceso' },
    { codigo: 'EnviadaACliente', nombre: 'Enviada a cliente' },
    { codigo: 'AprobadaPorCliente', nombre: 'Aprobada por cliente' },
    { codigo: 'Rechazada', nombre: 'Rechazada' },
  ];

  /** Mismas transiciones que valida el API (D2): Aprobada por cliente es final. */
  private static readonly TRANSICIONES: Record<EstatusCotizacionSimple, EstatusCotizacionSimple[]> = {
    EnProceso: ['EnviadaACliente'],
    EnviadaACliente: ['AprobadaPorCliente', 'Rechazada', 'EnProceso'],
    Rechazada: ['EnProceso'],
    AprobadaPorCliente: [],
  };
  /** Cotización que solo viene de CONTPAQ (sin capa SGC): solo consulta, sin flujo. Lo dice el API (contrato v1.2). */
  esInformativa: boolean = false;
  requerimientoVinculado: RequerimientoResumen | null = null;
  vinculoRequerimientoRemovido: boolean = false;
  enviandoRevision: boolean = false;
  esHeredada: boolean = false;
  partidas: PartidaSgc[] = [];
  partidasFormArray: FormArray;
  totales: TotalesSgc = {
    subtotal: 0,
    iva: 0,
    total: 0,
    costoDirecto: 0,
    utilidad: null,
    margenPorcentaje: null,
    margenBajo: false,
    partidasSinCosto: 0,
  };

  sgcVista: CotizacionSgcVista | null = null;
  seguimiento: ResumenSeguimiento | null = null;

  prospecto: ProspectoCotizacion | null = null;
  estatusCotizacion: EstatusCotizacionSimple | null = null;
  motivoRechazo: string | null = null;
  comentarioRechazo: string | null = null;
  pedidoInfo: CotizacionPedidoInfo | null = null;
  puedeConvertirAPedido = false;
  convirtiendoAPedido = false;

  get estatusSimple(): EstatusCotizacionSimple | null {
    if (this.esInformativa) {
      return null;
    }
    return this.estatusCotizacion || (mapearEtapaAEstatus(this.etapa) as EstatusCotizacionSimple) || 'EnProceso';
  }

  get nombreEstatusActual(): string {
    const est = this.estatusSimple;
    if (!est) return 'Informativa';
    const mapa: Record<string, string> = {
      EnProceso: 'En proceso',
      EnviadaACliente: 'Enviada a cliente',
      AprobadaPorCliente: 'Aprobada por cliente',
      Rechazada: 'Rechazada'
    };
    return mapa[est] || est;
  }

  get etapaEsEmitidaOCerrada(): boolean {
    return ['Emitida', 'EnSeguimiento', 'Ganada', 'Perdida', 'Cancelada', 'Vencida', 'CerradaSinRespuesta'].includes(this.etapa);
  }

  get etapaEsCerrada(): boolean {
    return ['Ganada', 'Perdida', 'Cancelada', 'Vencida', 'CerradaSinRespuesta'].includes(this.etapa);
  }

  get mensajeFranjaSoloLectura(): string {
    return `Esta cotización está «${this.nombreEstatusActual}» (v${this.version || 1}) y no se puede editar.`;
  }

  constructor(
    private fb: FormBuilder,
    private quotesService: QuotesService,
    private pedidosService: PedidosService,
    private route: ActivatedRoute,
    public router: Router,
    private clientsService: ClientsService,
    private prospectsService: ProspectosService,
    private _chatNotificationService: ChatNotificationService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private projectService: ProjectService
  ) { }

  ngOnInit(): void {
    this.quotesForm = this.fb.group({
      cotizacionProductosId: [0], // Cambiar de `cotizacionId` a `cotizacionProductosId`
      clienteId: [null, Validators.required],
      unidadDeNegocioId: [null, Validators.required],
      usuarioId: [0, Validators.required],
      requisitosEspeciales: [false, Validators.required],
      createdDate: [new Date()],
      updatedDate: [null],

      // Datos desnormalizados del cliente
      nombreCliente: [null, [Validators.maxLength(200)]],
      nombreEmpresa: [null, [Validators.maxLength(200)]],
      correo: [null, [Validators.email, Validators.maxLength(200)]],
      telefono: [null, [Validators.maxLength(50)]],
      rfc: [null, [Validators.maxLength(50)]],
      direccionCompleta: [null, [Validators.maxLength(300)]],
      estado: [null, [Validators.maxLength(100)]],
      estatus: [null, [Validators.maxLength(50)]],
      observaciones: [null, [Validators.maxLength(300)]],
    });
    this.getClientes();
    this.getProspects();

    const userData = JSON.parse(this.quotesService.userInformation);
    this.quotesForm.get("usuarioId").setValue(userData.usuario.id);

    this.route.paramMap.subscribe((params) => {
      const id = params.get("id");
      if (!id || id === "new") {
        this.quotesId = null; // Se trata de un nuevo proyecto
        this.folioContpaq = null;
      } else {
        this.quotesId = Number(id);
        this.loadQuotes(this.quotesId);
      }
    });

    // Al cambiar cliente, deshabilita prospecto
    this.quotesForm.get("cliente")?.valueChanges.subscribe((clienteId) => {
      const prospectoControl = this.quotesForm.get("prospecto");
      if (clienteId) {
        prospectoControl?.disable({ emitEvent: false });
        prospectoControl?.reset(); // Limpia selección
      } else {
        prospectoControl?.enable({ emitEvent: false });
      }
    });

    // Al cambiar prospecto, deshabilita cliente
    this.quotesForm.get("prospecto")?.valueChanges.subscribe((prospectoId) => {
      const clienteControl = this.quotesForm.get("cliente");
      if (prospectoId) {
        clienteControl?.disable({ emitEvent: false });
        clienteControl?.reset(); // Limpia selección
      } else {
        clienteControl?.enable({ emitEvent: false });
      }
    });

    this.getUnidadesDeNegocio();

    this.quotesForm
      .get("clienteId")
      ?.valueChanges.subscribe((clienteId: number | null) => {
        this.selectedClienteId = clienteId;
      });

    // Inicialización del formulario SGC
    this.sgcForm = this.fb.group({
      requerimientoId: [null],
      tipo: ['CS', [Validators.required]],
      moneda: ['MXN', [Validators.required]],
      tipoCambio: [null],
      vigenciaDias: [15, [Validators.required, Validators.min(1), Validators.max(365)]],
      penalizacionCancelacion: [null, [Validators.maxLength(500)]],
      condicionesPago: [null, [Validators.maxLength(1000)]],
      puntoEntrega: [null, [Validators.maxLength(300)]],
      condicionesEntrega: [null, [Validators.maxLength(1000)]],
      cuentaDeposito: [null, [Validators.maxLength(500)]],
      empresaEmisora: [1],
      exclusiones: [null, [Validators.maxLength(2000)]],
      observacionesRelevantes: [null, [Validators.maxLength(2000)]],
      contactoNombre: [null, [Validators.maxLength(200)]],
      contactoCorreo: [null, [Validators.email, Validators.maxLength(200)]],
      contactoTelefono: [null, [Validators.maxLength(50)]],
      anexosTecnicos: [null, [Validators.maxLength(1000)]],
      alcanceTecnico: [null],
      recursosRequeridos: [null],
      personalInvolucrado: [null],
      tiemposEstimados: [null],
      supuestosOperativos: [null],
      condicionesEjecucion: [null],
      riesgosLimitaciones: [null],
      entregables: [[]],
      costosIndirectos: [null, [Validators.min(0)]],
      margenAutorizadoPorcentaje: [null, [Validators.min(0), Validators.max(100)]],
    });

    this.sgcForm.get('moneda')?.valueChanges.subscribe((moneda) => {
      this.actualizarValidacionTipoCambio(moneda);
      // Jesús Ricardo (persona física) solo tiene cuenta en pesos: en dólares cotiza la S.A.
      if (moneda === 'USD') this.sgcForm.get('empresaEmisora')?.setValue(2, { emitEvent: false });
    });

    this.sgcForm.get('costosIndirectos')?.valueChanges.subscribe(() => {
      this.calcularTotales();
    });

    this.sgcForm.get('margenAutorizadoPorcentaje')?.valueChanges.subscribe(() => {
      this.calcularTotales();
    });

    this.partidasFormArray = this.fb.array([]);
    this.partidasFormArray.valueChanges.subscribe(() => {
      this.partidas = this.partidasFormArray.value;
      this.calcularTotales();
    });

    this.cargarCatalogos();
  }

  actualizarValidacionTipoCambio(moneda: string): void {
    const tcControl = this.sgcForm.get('tipoCambio');
    if (moneda === 'USD') {
      tcControl?.setValidators([Validators.required, Validators.min(0.0001)]);
    } else {
      tcControl?.clearValidators();
      tcControl?.setValue(null, { emitEvent: false });
    }
    tcControl?.updateValueAndValidity();
  }

  cargarCatalogos(): void {
    this.catalogoError = false;
    this.quotesService.catalogosSgc().subscribe({
      next: (cat) => {
        this.catalogos = cat;
        this.catalogoError = false;
      },
      error: () => {
        this.catalogoError = true;
      },
    });
  }

  loadQuotes(id: number): void {
    this.quotesId = id;
    this.quotesService.obtenerSgc(id).subscribe({
      next: (sgcRes) => {
        if (!sgcRes) {
          return;
        }

        if (!sgcRes.cotizacion) {
          this._chatNotificationService.showError(
            "Opps",
            "No se pudo cargar el encabezado de la cotización.",
            5000
          );
        } else {
          const quotes = sgcRes.cotizacion;
          this.cotizacion = quotes;
          this.quotesForm.patchValue({
            cotizacionProductosId: quotes.cotizacionProductosId,
            clienteId: quotes.clienteId ?? null,
            unidadDeNegocioId: quotes.unidadDeNegocioId ?? null,
            usuarioId: quotes.usuarioId ?? null,
            requisitosEspeciales: !!quotes.requisitosEspeciales,
            createdDate: quotes.createdDate,
            updatedDate: quotes.updatedDate,
            nombreCliente: quotes.nombreCliente,
            nombreEmpresa: quotes.nombreEmpresa,
            correo: quotes.correo,
            telefono: quotes.telefono,
            rfc: quotes.rfc,
            direccionCompleta: quotes.direccionCompleta,
            estado: quotes.estado,
            estatus: quotes.estatus ?? null,
            observaciones: quotes.observaciones,
          });
        }

        this.partidas = sgcRes.partidas || [];
        this.sincronizarPartidasFormArray(this.partidas);
        this.faltantes = sgcRes.faltantes || [];
        this.requerimientoVinculado = sgcRes.requerimiento || null;
        this.vinculoRequerimientoRemovido = false;
        this.revisionesVigentes = sgcRes.revisiones || [];
        this.revisionesRequeridas = sgcRes.revisionesRequeridas || [];
        this.sgcVista = sgcRes.sgc || null;
        this.folioContpaq = sgcRes.cotizacion?.folioContpaq || null;
        this.seguimiento = sgcRes.seguimiento || null;

        this.prospecto = sgcRes.prospecto || null;
        this.estatusCotizacion = sgcRes.estatusCotizacion || null;
        this.motivoRechazo = sgcRes.motivoRechazo || null;
        this.comentarioRechazo = sgcRes.comentarioRechazo || null;

        this.acciones = sgcRes.acciones || {
          editar: true,
          enviarRevision: false,
          volverBorrador: false,
          revisar: [],
          emitir: false,
          nuevaVersion: false,
        };

        if (sgcRes.sgc) {
          this.procesoRefresco++;
          this.esHeredada = false;
          this.folio = sgcRes.sgc.folio;
          this.version = sgcRes.sgc.version;
          this.etapa = sgcRes.sgc.etapa || 'Borrador';
          this.actualizarValidacionTipoCambio(sgcRes.sgc.moneda);
          this.sgcForm.patchValue(sgcRes.sgc);
        } else {
          this.esHeredada = !!sgcRes.partidasHeredadas;
          this.folio = null;
          this.version = null;
          this.etapa = 'Borrador';
          this.actualizarValidacionTipoCambio('MXN');
          this.sgcForm.patchValue({
            requerimientoId: null,
            tipo: 'CS',
            moneda: 'MXN',
            tipoCambio: null,
            vigenciaDias: 15,
            empresaEmisora: 1,
            entregables: [],
          });
        }

        if (this.prospecto) {
          this.quotesForm.get('clienteId')?.clearValidators();
          this.quotesForm.get('clienteId')?.updateValueAndValidity({ emitEvent: false });

          const p = this.prospecto;
          if (!this.sgcForm.get('contactoNombre')?.value && p.nombreContacto) {
            this.sgcForm.get('contactoNombre')?.setValue(p.nombreContacto);
          }
          if (!this.sgcForm.get('contactoCorreo')?.value && p.email) {
            this.sgcForm.get('contactoCorreo')?.setValue(p.email);
          }
          if (!this.sgcForm.get('contactoTelefono')?.value && p.telefono) {
            this.sgcForm.get('contactoTelefono')?.setValue(p.telefono);
          }

          if (!this.quotesForm.get('nombreCliente')?.value && p.nombreContacto) {
            this.quotesForm.get('nombreCliente')?.setValue(p.nombreContacto);
          }
          if (!this.quotesForm.get('nombreEmpresa')?.value && p.empresa) {
            this.quotesForm.get('nombreEmpresa')?.setValue(p.empresa);
          }
          if (!this.quotesForm.get('telefono')?.value && p.telefono) {
            this.quotesForm.get('telefono')?.setValue(p.telefono);
          }
          if (!this.quotesForm.get('correo')?.value && p.email) {
            this.quotesForm.get('correo')?.setValue(p.email);
          }
        } else {
          this.quotesForm.get('clienteId')?.setValidators(Validators.required);
          this.quotesForm.get('clienteId')?.updateValueAndValidity({ emitEvent: false });
        }

        this.esInformativa = sgcRes.informativa === true;
        this.pedidoInfo = sgcRes.pedido || null;
        this.puedeConvertirAPedido = sgcRes.puedeConvertirAPedido === true;

        const editablePorEstatus = this.estatusSimple === 'EnProceso' || (!this.quotesId && !this.esInformativa);
        if (!this.acciones.editar || this.esInformativa || !editablePorEstatus) {
          this.soloLectura = true;
          this.quotesForm.disable({ emitEvent: false });
          this.sgcForm.disable({ emitEvent: false });
          this.partidasFormArray.disable({ emitEvent: false });
        } else {
          this.soloLectura = false;
          this.quotesForm.enable({ emitEvent: false });
          this.sgcForm.enable({ emitEvent: false });
          this.partidasFormArray.enable({ emitEvent: false });
        }

        if (sgcRes.totales) {
          this.totales = sgcRes.totales;
          this.subtotal = sgcRes.totales.subtotal;
          this.iva = sgcRes.totales.iva;
          this.total = sgcRes.totales.total;
        } else {
          this.calcularTotales();
        }
      },
      error: (err) => {
        this._chatNotificationService.showError(
          "Opps",
          err?.error?.mensaje || "Hubo un error al cargar la cotización.",
          5000
        );
      },
    });
  }

  onRequerimientoChange(req: RequerimientoResumen | null): void {
    this.requerimientoVinculado = req;
    if (req === null) {
      this.vinculoRequerimientoRemovido = true;
      this.sgcForm.get('requerimientoId')?.setValue(0);
    } else {
      this.vinculoRequerimientoRemovido = false;
      this.sgcForm.get('requerimientoId')?.setValue(req.id);
    }
    this.sgcForm.markAsDirty();
  }

  armarDtoGuardar(): GuardarCotizacionSgc {
    const formVal = this.quotesForm.getRawValue();
    const cotizacion: CotizacionSgcCabecera = {
      cotizacionProductosId: formVal.cotizacionProductosId || this.quotesId || 0,
      clienteId: formVal.clienteId || null,
      unidadDeNegocioId: formVal.unidadDeNegocioId || null,
      requisitosEspeciales: !!formVal.requisitosEspeciales,
      nombreCliente: formVal.nombreCliente || null,
      nombreEmpresa: formVal.nombreEmpresa || null,
      correo: formVal.correo || null,
      telefono: formVal.telefono || null,
      rfc: formVal.rfc || null,
      direccionCompleta: formVal.direccionCompleta || null,
      estado: formVal.estado || null,
      estatus: formVal.estatus || null,
      observaciones: formVal.observaciones || null,
    };

    const sgcVal = this.sgcForm.getRawValue();
    let reqId: number | null | undefined = sgcVal.requerimientoId;
    if (this.vinculoRequerimientoRemovido) {
      reqId = 0;
    } else if (this.requerimientoVinculado) {
      reqId = this.requerimientoVinculado.id;
    }

    const sgc: CotizacionSgcDatos = {
      ...sgcVal,
      requerimientoId: reqId,
      entregables: sgcVal.entregables || [],
    };

    const partidasEnviar: PartidaSgc[] =
      this.partidasFormArray && this.partidasFormArray.length > 0
        ? this.partidasFormArray.getRawValue()
        : (this.partidas || []);

    return {
      cotizacion,
      sgc,
      partidas: partidasEnviar || [],
    };
  }

  saveQuotes(): void {
    if (this.guardando) {
      return;
    }

    this.erroresGuardado = [];
    const dto = this.armarDtoGuardar();
    this.guardando = true;

    this.quotesService.guardarSgc(dto).subscribe({
      next: (res) => {
        this.guardando = false;
        const folio = res?.data?.folio || '';
        this._chatNotificationService.showSuccess(
          'Éxito',
          `Cotización ${folio} guardada correctamente`,
          3000
        );
        // Guardar ya no saca a la lista: se queda en la cotización. La nueva pasa a su URL con id
        // (replaceUrl para que «atrás» no regrese al formulario vacío); la existente se recarga.
        this.quotesForm.markAsPristine();
        this.sgcForm.markAsPristine();
        this.partidasFormArray?.markAsPristine();
        const id = Number(res?.data?.cotizacionProductosId) || this.quotesId;
        if (!id) {
          return;
        }
        if (this.quotesId !== id) {
          this.router.navigate(['/dashboards/quote-products', id], { replaceUrl: true });
        } else {
          this.loadQuotes(id);
        }
      },
      error: (err) => {
        this.guardando = false;
        if (err.status === 400 && err.error?.errores?.length > 0) {
          this.erroresGuardado = err.error.errores;
        } else {
          const msg = err.error?.mensaje || 'No se pudo guardar la cotización.';
          this.erroresGuardado = [msg];
          this._chatNotificationService.showError('Opps', msg, 5000);
        }
      },
    });
  }

  /** Cambios del usuario desde que se cargó o desde el último guardado (guardar marca los formularios como limpios). */
  get hayCambiosSinGuardar(): boolean {
    return !!(this.quotesForm?.dirty || this.sgcForm?.dirty || this.partidasFormArray?.dirty);
  }

  /** El estatus actual siempre se puede ver; solo se habilitan los destinos que el API permite. */
  puedeIrAEstatus(codigo: string): boolean {
    const actual = this.estatusSimple;
    if (!actual) {
      return false;
    }
    return codigo === actual || QuoteDetailsComponent.TRANSICIONES[actual].includes(codigo as EstatusCotizacionSimple);
  }

  get campoEstatusDeshabilitado(): boolean {
    const actual = this.estatusSimple;
    return this.cambiandoEstatus || !actual || QuoteDetailsComponent.TRANSICIONES[actual].length === 0;
  }

  get detalleEstatusCampo(): string {
    const actual = this.estatusSimple;
    if (actual === 'Rechazada') {
      const motivo = this.nombreMotivoCierre(this.motivoRechazo);
      const comentario = this.comentarioRechazo ? ` · ${this.comentarioRechazo}` : '';
      return motivo ? `Motivo: ${motivo}${comentario}` : 'Rechazada por el cliente.';
    }
    if (actual === 'AprobadaPorCliente') {
      return 'Aprobada por el cliente: ya no cambia de estatus.';
    }
    return 'Elige el siguiente estatus; se aplica al confirmar.';
  }

  /**
   * El campo solo cambia cuando el API confirma (loadQuotes lo refresca), así que se regresa de inmediato al
   * estatus actual y se dispara la misma acción que el botón del encabezado (confirmaciones y motivo incluidos).
   */
  cambiarEstatusDesdeCampo(nuevo: string, campo?: { value: unknown }): void {
    const actual = this.estatusSimple;
    if (campo) {
      campo.value = actual;
    }
    if (!nuevo || nuevo === actual || !this.puedeIrAEstatus(nuevo)) {
      return;
    }
    switch (nuevo) {
      case 'EnviadaACliente':
        this.enviarACliente();
        break;
      case 'AprobadaPorCliente':
        void this.aprobarPorCliente();
        break;
      case 'Rechazada':
        this.abrirRechazoDialog();
        break;
      case 'EnProceso':
        this.regresarAEnProceso();
        break;
    }
  }

  /** Cotización informativa de CONTPAQ: crea el lead y el requerimiento aprobado y la deja En proceso (con estatus y seguimiento). */
  async iniciarProceso(): Promise<void> {
    if (!this.quotesId || this.iniciandoProceso) {
      return;
    }
    const confirmacion = await Swal.fire({
      title: '¿Iniciar proceso desde lead?',
      text: 'Se creará un lead y un requerimiento aprobado con los datos de esta cotización',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, iniciar proceso',
      cancelButtonText: 'Cancelar',
    });
    if (!confirmacion.isConfirmed) {
      return;
    }
    this.iniciandoProceso = true;
    this.quotesService.iniciarProceso(this.quotesId).subscribe({
      next: (res: any) => {
        this.iniciandoProceso = false;
        this.procesoRefresco++;
        this.loadQuotes(this.quotesId!);
        Swal.fire({
          icon: 'success',
          title: 'Proceso iniciado',
          text: `Se creó el requerimiento ${res?.requerimientoFolio || ''} y el lead asociado.`,
          timer: 2000,
          showConfirmButton: false,
        });
      },
      error: (err: any) => {
        this.iniciandoProceso = false;
        Swal.fire({
          icon: 'error',
          title: 'Error al iniciar proceso',
          text: err?.error?.mensaje || 'No se pudo iniciar el proceso.',
        });
      },
    });
  }

  enviarACliente(): void {
    if (!this.quotesId || this.cambiandoEstatus) return;
    if (this.hayCambiosSinGuardar) {
      // La instantánea de la versión se toma de lo guardado: enviar ahora perdería lo editado.
      this._chatNotificationService.showError('Opps', 'Guarda los cambios antes de enviar la cotización al cliente.', 5000);
      return;
    }
    this.cambiandoEstatus = true;
    this.quotesService.cambiarEstatusSgc(this.quotesId, { estatus: 'EnviadaACliente' }).subscribe({
      next: () => {
        this.cambiandoEstatus = false;
        this._chatNotificationService.showSuccess('Éxito', 'La cotización fue marcada como enviada a cliente.', 3000);
        this.loadQuotes(this.quotesId!);
      },
      error: (err) => {
        this.cambiandoEstatus = false;
        const msg = err?.error?.mensaje || 'No se pudo enviar la cotización a cliente.';
        this._chatNotificationService.showError('Opps', msg, 5000);
      }
    });
  }

  async aprobarPorCliente(): Promise<void> {
    if (!this.quotesId || this.cambiandoEstatus) return;
    // «Aprobada por cliente» no tiene vuelta atrás: se confirma.
    const confirmacion = await Swal.fire({
      title: '¿El cliente aprobó la cotización?',
      text: 'Quedará como «Aprobada por cliente» y ya no se podrá cambiar su estatus.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, aprobada',
      cancelButtonText: 'Cancelar',
    });
    if (!confirmacion.isConfirmed) return;
    this.cambiandoEstatus = true;
    this.quotesService.cambiarEstatusSgc(this.quotesId, { estatus: 'AprobadaPorCliente' }).subscribe({
      next: () => {
        this.cambiandoEstatus = false;
        this._chatNotificationService.showSuccess('Éxito', 'La cotización fue marcada como aprobada por cliente.', 3000);
        this.loadQuotes(this.quotesId!);
      },
      error: (err) => {
        this.cambiandoEstatus = false;
        const msg = err?.error?.mensaje || 'No se pudo aprobar la cotización.';
        this._chatNotificationService.showError('Opps', msg, 5000);
      }
    });
  }

  regresarAEnProceso(): void {
    if (!this.quotesId || this.cambiandoEstatus) return;
    this.cambiandoEstatus = true;
    this.quotesService.cambiarEstatusSgc(this.quotesId, { estatus: 'EnProceso' }).subscribe({
      next: () => {
        this.cambiandoEstatus = false;
        this._chatNotificationService.showSuccess('Éxito', 'La cotización regresó a En proceso.', 3000);
        this.loadQuotes(this.quotesId!);
      },
      error: (err) => {
        this.cambiandoEstatus = false;
        const msg = err?.error?.mensaje || 'No se pudo cambiar el estatus.';
        this._chatNotificationService.showError('Opps', msg, 5000);
      }
    });
  }

  async convertirAPedido(): Promise<void> {
    if (!this.quotesId || this.convirtiendoAPedido) return;

    const confirmacion = await Swal.fire({
      title: '¿Convertir a pedido?',
      text: 'Se creará el pedido con los datos de esta cotización',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, convertir a pedido',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    this.convirtiendoAPedido = true;
    this.pedidosService.convertirDesdeCotizacion(this.quotesId).subscribe({
      next: (pedido) => {
        this.convirtiendoAPedido = false;
        this.router.navigate(['/crm/pedidos', pedido.id]);
      },
      error: (err) => {
        this.convirtiendoAPedido = false;
        const msg = err?.error?.mensaje || 'No se pudo convertir a pedido.';
        Swal.fire({
          icon: 'error',
          title: 'Error al convertir a pedido',
          text: msg
        });
      }
    });
  }

  irAPedido(pedidoId: number): void {
    this.router.navigate(['/crm/pedidos', pedidoId]);
  }

  abrirRechazoDialog(): void {
    if (!this.quotesId || this.cambiandoEstatus) return;
    const dialogRef = this.dialog.open(RechazoDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      data: {
        cotizacionId: this.quotesId,
        catalogos: this.catalogos
      }
    });

    dialogRef.afterClosed().subscribe((res: RechazoDialogResultado | undefined) => {
      if (res?.motivo) {
        this.cambiandoEstatus = true;
        this.quotesService.cambiarEstatusSgc(this.quotesId!, {
          estatus: 'Rechazada',
          motivo: res.motivo,
          comentario: res.comentario
        }).subscribe({
          next: () => {
            this.cambiandoEstatus = false;
            this._chatNotificationService.showSuccess('Éxito', 'La cotización fue marcada como rechazada.', 3000);
            this.loadQuotes(this.quotesId!);
          },
          error: (err) => {
            this.cambiandoEstatus = false;
            const msg = err?.error?.mensaje || 'No se pudo rechazar la cotización.';
            this._chatNotificationService.showError('Opps', msg, 5000);
          }
        });
      }
    });
  }

  abrirCierreDialog(): void {
    if (!this.acciones?.cerrar || this.acciones.cerrar.length === 0) {
      return;
    }
    const dialogRef = this.dialog.open(CierreDialogComponent, {
      width: '36rem',
      maxWidth: '95vw',
      maxHeight: '90vh',
      disableClose: true,
      data: {
        cotizacionId: this.quotesId,
        total: this.totales?.total || this.total || 0,
        moneda: this.sgcForm.get('moneda')?.value || 'MXN',
        accionesCerrar: this.acciones.cerrar,
        catalogos: this.catalogos,
      },
    });

    dialogRef.afterClosed().subscribe((res: CierreDialogResultado | false | undefined) => {
      if (res && res.conflicto) {
        // El API dijo 409: la cotizacion ya cambio; se avisa y se recarga para ver el estado real
        this._chatNotificationService.showError('Opps', res.mensaje || 'La cotización cambió. Recárgala e inténtalo de nuevo.', 5000);
        this.loadQuotes(this.quotesId);
      } else if (res && res.guardado) {
        this.loadQuotes(this.quotesId);
      }
    });
  }

  nombreMotivoCierre(codigo?: string | null): string {
    return this.nombreDeCatalogo(this.catalogos?.motivosCierre, MOTIVOS_CIERRE_DEFECTO, codigo);
  }

  nombreTipoEvidencia(codigo?: string | null): string {
    return this.nombreDeCatalogo(this.catalogos?.tiposEvidencia, TIPOS_EVIDENCIA_DEFECTO, codigo);
  }

  // Nunca se muestra un codigo crudo (FaltaPresupuesto, OrdenCompra): nombre del catalogo del API o, si aun no llego, el de respaldo
  private nombreDeCatalogo(lista: CatalogoItem[] | undefined, respaldo: CatalogoItem[], codigo?: string | null): string {
    if (!codigo) {
      return '';
    }
    const fuente = lista && lista.length > 0 ? lista : respaldo;
    return fuente.find((i) => i.codigo === codigo)?.nombre ?? codigo;
  }

  sincronizarPartidasFormArray(partidas: PartidaSgc[]): void {
    if (!this.partidasFormArray) {
      this.partidasFormArray = this.fb.array([]);
    }
    this.partidasFormArray.clear();
    for (const p of partidas) {
      this.partidasFormArray.push(
        this.fb.group({
          partida: [p.partida],
          tipoConcepto: [p.tipoConcepto || 'Material'],
          materialServicio: [p.materialServicio || '', Validators.required],
          descripcion: [p.descripcion || null],
          codigoProducto: [p.codigoProducto || null],
          productoId: [p.productoId || null],
          unidad: [p.unidad || 'PZA', Validators.required],
          cantidad: [p.cantidad ?? 1, [Validators.required, Validators.min(0.0001)]],
          precioUnitario: [p.precioUnitario ?? 0, [Validators.required, Validators.min(0)]],
          descuento: [p.descuento ?? 0, [Validators.min(0)]],
          costoUnitario: [p.costoUnitario ?? null],
          tiempoEntregaDias: [p.tiempoEntregaDias ?? null],
          notas: [p.notas || null],
          heredada: [p.heredada || false],
        })
      );
    }
  }

  updateValue(event: Event, controlName: string) {
    let input = event.target as HTMLInputElement;

    // Remover caracteres no numéricos excepto el punto decimal
    let rawValue = input.value.replace(/[^0-9.]/g, "");

    // Actualizar el FormControl dinámicamente
    this.quotesForm.get(controlName)?.setValue(rawValue);
  }

  getClientes(): void {
    this.clientsService.getClient().subscribe((data) => {
      this.clients = data;
      this.filteredClients = this.clients;

      // Suscribirse al filtro con debounce
      this.clienteFiltro.valueChanges
        .pipe(debounceTime(200))
        .subscribe((value: string) => {
          const filterValue = value?.toLowerCase() || "";
          this.filteredClients = this.clients.filter((client) =>
            `${client.clienteId} - ${client.nombre}`
              .toLowerCase()
              .includes(filterValue)
          );
        });
    });
  }

  getProspects(): void {
    this.prospectsService.getProspectos().subscribe((res: any) => {
      this.prospects = res.data;
      this.filteredProspects = this.prospects;

      // Suscribirse al filtro con debounce
      this.prospectFiltro.valueChanges
        .pipe(debounceTime(200))
        .subscribe((value: string) => {
          const filterValue = value?.toLowerCase() || "";
          this.filteredProspects = this.prospects.filter((prospect) =>
            `${prospect.prospectoId} - ${prospect.empresa}`
              .toLowerCase()
              .includes(filterValue)
          );
        });
    });
  }

  onClienteSelected(cliente: any): void {
    this.clientsService.getClientById(cliente).subscribe((data) => {
      if (data) {
        this.quotesForm.patchValue({
          direccionCompleta: data.direccion || "",
          nombreCliente: data.nombre || "",
          nombreEmpresa: data.empresa || "",
          correo: data.email || "",
          telefono: data.telefono || "",
          rfc: data.rfc || "",
          estado: data.estado || "",
          observaciones: data.observaciones || "",
        });

        // Forzar la detección de cambios
        this.cdr.detectChanges();
      }
    });
    // Forzar la detección de cambios
    this.cdr.detectChanges();
  }

  abrirModalCliente(event: MouseEvent): void {
    event.stopPropagation();

    const clienteId = this.quotesForm.get("clienteId")?.value;

    const dialogRef = this.dialog.open(AddClientComponent, {
      width: "600px",
      data: {
        clienteId: clienteId > 0 ? clienteId : null,
      },
    });

    dialogRef.afterClosed().subscribe((nuevoCliente) => {
      if (nuevoCliente) {
        // Si se ha creado un nuevo cliente, actualiza la lista de clientes
        this.getClientes();
        // Selecciona el nuevo cliente en el formulario
        this.quotesForm.get("cliente")?.setValue(nuevoCliente.clienteId);
        this.onClienteSelected(nuevoCliente.clienteId);
      }
    });
  }

  getUnidadesDeNegocio(): void {
    this.projectService
      .getUnidadesDeNegocio()
      .subscribe((data) => (this.unidadesDeNegocio = data));
  }

  clearClienteSeleccionado(): void {
    this.quotesForm.get("clienteId")?.setValue(null);
    this.selectedClienteId = null;
  }

  toggleEntregable(codigo: string, checked: boolean): void {
    const list: string[] = [...(this.sgcForm.get('entregables')?.value || [])];
    if (checked && !list.includes(codigo)) {
      list.push(codigo);
    } else if (!checked) {
      const idx = list.indexOf(codigo);
      if (idx >= 0) {
        list.splice(idx, 1);
      }
    }
    this.sgcForm.get('entregables')?.setValue(list);
    this.sgcForm.get('entregables')?.markAsDirty();
  }

  // Calcular subtotal, iva y total (siempre desde las partidas de la tabla)
  calcularTotales() {
    const list = this.partidasFormArray && this.partidasFormArray.length > 0
      ? this.partidasFormArray.value
      : (this.partidas || []);

    const tot = totalesSgc(
      list,
      this.sgcForm?.get("costosIndirectos")?.value,
      this.sgcForm?.get("margenAutorizadoPorcentaje")?.value
    );
    this.totales = tot;
    this.subtotal = tot.subtotal;
    this.iva = tot.iva;
    this.total = tot.total;
  }

  private nombreUsuarioActual(): string | null {
    try {
      const nombre = JSON.parse(this.quotesService.userInformation)?.usuario?.nombreUsuario;
      // Un correo no es un nombre para imprimir como asesor.
      return nombre && !String(nombre).includes('@') ? nombre : null;
    } catch {
      return null;
    }
  }

  openCotizacionPreview(): void {
    // Lo que se ve en el formulario (aunque aun no se guarde); una cotizacion nueva no tiene datos cargados
    const cotizacion = {
      ...(this.cotizacion ?? {}),
      ...this.quotesForm.value,
      cotizacionProductosId: this.quotesId ?? this.quotesForm.value.cotizacionProductosId ?? null,
      folioContpaq: this.folioContpaq,
      subtotal: this.subtotal,
      iva: this.iva,
      total: this.total,
    };

    const partidasList = this.partidasFormArray && this.partidasFormArray.length > 0
      ? this.partidasFormArray.value
      : (this.partidas || []);

    this.dialog.open(QuotePdfDialogComponent, {
      data: {
        cotizacion,
        sgc: {
          ...this.sgcForm?.value,
          folio: this.folio,
          version: this.version,
          etapa: this.etapa,
          creadoPorNombre: this.sgcVista?.creadoPorNombre ?? null,
        },
        partidas: partidasList,
        totales: this.totales,
        // Si la cotización no tiene quien la elaboró en el SGC (p. ej. viene de CONTPAQ), quien la descarga es el asesor.
        asesor: this.sgcVista?.creadoPorNombre || this.nombreUsuarioActual(),
      },
      width: "820px", // un poco más que 794px para márgenes
      panelClass: "dialog-a4",
    });
  }
}
