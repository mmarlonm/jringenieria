import { ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { PedidoDetalleComponent } from './pedido-detalle.component';
import { PedidosService } from '../pedidos.service';
import { PedidoArchivoItem, PedidoDetalle } from '../pedidos.types';
import { MatDialog } from '@angular/material/dialog';
import { VisorArchivoDialogComponent } from '../../../../../shared/components/visor-archivo/visor-archivo-dialog.component';

describe('PedidoDetalleComponent (F3)', () => {
    let component: PedidoDetalleComponent;
    let fixture: ComponentFixture<PedidoDetalleComponent>;
    let pedidosServiceSpy: jasmine.SpyObj<PedidosService>;
    let router: Router;

    const mockPedido: PedidoDetalle = {
        id: 10,
        folio: 'PED-2026-0010',
        estatus: 'Recibido',
        tipo: 'CT',
        tipoServicio: 'Proyecto',
        prioridad: 'Media',
        clienteNombre: 'Industrias Alfa',
        unidadId: 1,
        sucursalNombre: 'Matriz Querétaro',
        moneda: 'MXN',
        montoPedido: 350000,
        responsableUsuarioId: 5,
        responsableNombre: 'Carlos Vendedor',
        cotizacionProductosId: 105,
        cotizacionFolio: 'COT-2026-0105',
        cotizacionVersion: 1,
        tipoCambio: 1,
        subtotal: 301724.14,
        iva: 48275.86,
        total: 350000,
        requerimientoId: 22,
        requerimientoFolio: 'REQ-2026-0022',
        creadoPorUsuarioId: 5,
        numeroOC: 'OC-9988',
        fechaOC: '2026-11-20',
        condicionesPago: '50% anticipo, 50% contra entrega',
        requiereAnticipo: true,
        anticipoMonto: 175000,
        tieneContrato: false,
        observaciones: 'Entregar en planta 2',
        fechaRegistro: '2026-11-27T09:00:00Z',
        alertas: ['Sin respaldo documental'],
        partidas: [
            {
                id: 1,
                partida: 1,
                codigo: 'TAB-01',
                descripcion: 'Tablero de distribución',
                unidad: 'PZA',
                cantidad: 1,
                precioUnitario: 350000,
                descuento: 0,
                importe: 350000
            }
        ],
        verificacion: [
            { punto: 'DatosCliente', nombre: 'Datos del cliente', cumple: true },
            { punto: 'DatosFiscales', nombre: 'Datos fiscales', cumple: true },
            { punto: 'NumeroOC', nombre: 'Número de OC', cumple: true },
            { punto: 'Fecha', nombre: 'Fecha de la OC', cumple: true },
            { punto: 'ReferenciaCotizacion', nombre: 'Referencia de la cotización', cumple: true },
            { punto: 'ProductosServicios', nombre: 'Productos / Servicios solicitados', cumple: true },
            { punto: 'Cantidades', nombre: 'Cantidades solicitadas', cumple: true },
            { punto: 'CondicionesEconomicas', nombre: 'Condiciones económicas', cumple: true },
            { punto: 'MetodoPago', nombre: 'Método de pago', cumple: true },
            { punto: 'CondicionesPago', nombre: 'Condiciones de pago', cumple: true },
            { punto: 'LugarEntrega', nombre: 'Lugar de entrega', cumple: true },
            { punto: 'TiemposRequeridos', nombre: 'Tiempos requeridos', cumple: true },
            { punto: 'Impuestos', nombre: 'Impuestos aplicables', cumple: true }
        ],
        validaciones: [
            { area: 'Sucursal', nombre: 'Sucursal', estatus: 'Pendiente' },
            { area: 'Ingenieria', nombre: 'Ingeniería', estatus: 'Pendiente' },
            { area: 'Administracion', nombre: 'Administración', estatus: 'Pendiente' }
        ],
        archivos: [],
        facturacion: {
            programado: 0,
            facturado: 0,
            cobrado: 0,
            pendientePorProgramar: 350000,
            filas: []
        },
        modificaciones: [],
        cotizacionArchivos: [],
        permisos: {
            puedeEditar: true,
            puedeVerificar: true,
            puedeValidar: ['Sucursal'],
            puedeLiberar: false,
            puedeFacturar: false,
            puedeCerrar: false,
            puedeCancelar: true
        }
    };

    beforeEach(async () => {
        pedidosServiceSpy = jasmine.createSpyObj('PedidosService', [
            'obtenerCatalogos',
            'obtenerPorId',
            'actualizar',
            'actualizarVerificacion',
            'enviarValidacion',
            'recordarValidacion',
            'validarArea',
            'subirArchivo',
            'subirComprobantePago',
            'descargarArchivo',
            'descargarCotizacionArchivo',
            'eliminarArchivo',
            'liberar',
            'programarFacturacion',
            'actualizarFacturacionFila',
            'verificarPago',
            'quitarVerificacionPago',
            'obtenerBitacora',
            'agregarBitacora',
            'iniciarEjecucion',
            'entregar',
            'reabrirEjecucion',
            'cerrar',
            'cancelar',
            'registrarModificacion',
            'aprobarModificacionCliente',
            'aplicarModificacion',
            'cancelarModificacion',
            'obtenerCompras',
            'marcarCompraMaterial',
            'vincularSolicitudCompra',
            'desvincularSolicitudCompra'
        ]);

        pedidosServiceSpy.obtenerCatalogos.and.returnValue(
            of({
                estatus: [],
                tipos: [],
                tiposServicio: [],
                prioridades: [],
                tiposArchivo: [],
                areasValidacion: [],
                puntosVerificacion: [],
                estatusFacturacion: [],
                tiposBitacora: []
            })
        );
        pedidosServiceSpy.obtenerPorId.and.callFake(() => of(JSON.parse(JSON.stringify(mockPedido))));
        pedidosServiceSpy.obtenerBitacora.and.returnValue(of([]));
        pedidosServiceSpy.obtenerCompras.and.returnValue(of({ requiereCompraMaterial: false, puedeEditar: true, solicitudes: [] }));

        await TestBed.configureTestingModule({
            imports: [PedidoDetalleComponent, NoopAnimationsModule, RouterTestingModule],
            providers: [
                { provide: PedidosService, useValue: pedidosServiceSpy },
                {
                    provide: ActivatedRoute,
                    useValue: { params: of({ id: '10' }) }
                }
            ]
        }).compileComponents();

        router = TestBed.inject(Router);
        spyOn(router, 'navigate');

        fixture = TestBed.createComponent(PedidoDetalleComponent);
        component = fixture.componentInstance;
    });

    it('Cabecera_con_la_cadena_de_origen_y_enlaces', fakeAsync(() => {
        component.ngOnInit();
        tick();
        fixture.detectChanges();
        flush();

        const el = fixture.nativeElement as HTMLElement;
        const folio = el.querySelector('[data-testid="cabecera-folio"]');
        expect(folio?.textContent).toContain('PED-2026-0010');

        const cadena = el.querySelector('[data-testid="cadena-origen"]');
        expect(cadena).not.toBeNull();

        const linkLead = el.querySelector('[data-testid="link-lead"]');
        expect(linkLead).not.toBeNull();

        const linkReq = el.querySelector('[data-testid="link-req"]');
        expect(linkReq?.textContent).toContain('REQ-2026-0022');

        const linkCot = el.querySelector('[data-testid="link-cot"]');
        expect(linkCot?.textContent).toContain('COT-2026-0105');

        const linkPed = el.querySelector('[data-testid="link-ped"]');
        expect(linkPed?.textContent).toContain('PED-2026-0010');
    }));

    it('Campos_editables_solo_con_puedeEditar', fakeAsync(() => {
        // Caso 1: puedeEditar = true
        component.ngOnInit();
        tick();
        fixture.detectChanges();
        flush();

        expect(component.resumenForm.enabled).toBeTrue();
        const btnGuardar = fixture.nativeElement.querySelector('[data-testid="btn-guardar-resumen"]');
        expect(btnGuardar).not.toBeNull();

        // Caso 2: puedeEditar = false
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                permisos: { ...mockPedido.permisos, puedeEditar: false }
            })
        );
        component.ngOnInit();
        tick();
        fixture.detectChanges();
        flush();

        expect(component.resumenForm.disabled).toBeTrue();
        const btnGuardar2 = fixture.nativeElement.querySelector('[data-testid="btn-guardar-resumen"]');
        expect(btnGuardar2).toBeNull();
    }));

    it('Verificacion_guarda_y_exige_comentario_en_discrepancia', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        // Poner un punto en false sin aclaración ni comentario
        component.verificacionItems[0].cumple = false;
        component.verificacionItems[0].discrepanciaAclarada = false;
        component.verificacionItems[0].comentario = '';

        spyOn(Swal, 'fire');
        component.guardarVerificacion();
        tick();
        flush();

        expect(Swal.fire).toHaveBeenCalledWith(
            jasmine.objectContaining({
                icon: 'warning',
                title: 'Discrepancia sin aclarar'
            })
        );
        expect(pedidosServiceSpy.actualizarVerificacion).not.toHaveBeenCalled();

        // Ahora aclarar discrepancia pero con comentario corto (< 10)
        component.verificacionItems[0].discrepanciaAclarada = true;
        component.verificacionItems[0].comentario = 'muy corto';
        component.guardarVerificacion();
        tick();
        flush();

        expect(Swal.fire).toHaveBeenCalledWith(
            jasmine.objectContaining({
                icon: 'warning',
                title: 'Comentario requerido'
            })
        );
        expect(pedidosServiceSpy.actualizarVerificacion).not.toHaveBeenCalled();

        // Ahora con comentario válido (>= 10)
        component.verificacionItems[0].comentario = 'Aclarado con el cliente mediante correo de fecha 2026-11-27';
        // El API responde con el PEDIDO completo, no con la lista de puntos.
        pedidosServiceSpy.actualizarVerificacion.and.returnValue(of({ ...component.pedido!, verificacion: component.verificacionItems.map((v) => ({ ...v })) } as any));
        component.guardarVerificacion();
        tick();
        flush();

        expect(pedidosServiceSpy.actualizarVerificacion).toHaveBeenCalledWith(10, component.verificacionItems);
        expect(component.guardandoVerificacion).toBeFalse();
        expect(Array.isArray(component.verificacionItems)).toBeTrue();
        expect(component.verificacionItems.length).toBe(component.pedido!.verificacion.length);
    }));

    it('Enviar_a_validacion_muestra_los_faltantes_del_API', fakeAsync(() => {
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 1; // Tab Verificación
        fixture.detectChanges();
        flush();

        pedidosServiceSpy.enviarValidacion.and.returnValue(
            throwError(() => ({
                status: 409,
                error: {
                    mensaje: 'No se puede enviar a validación.',
                    faltantes: ['El punto «MetodoPago» no está marcado como cumple.']
                }
            }))
        );

        component.enviarAValidacion();
        tick();
        fixture.detectChanges();
        flush();

        expect(component.enviandoValidacion).toBeFalse();
        expect(component.faltantesValidacion.length).toBe(1);
        expect(component.faltantesValidacion[0]).toContain('MetodoPago');

        const el = fixture.nativeElement as HTMLElement;
        const alertaFaltantes = el.querySelector('[data-testid="alerta-faltantes-validacion"]');
        expect(alertaFaltantes).not.toBeNull();
        expect(alertaFaltantes?.textContent).toContain('MetodoPago');
    }));

    it('Validacion_pinta_botones_solo_de_las_areas_permitidas', fakeAsync(() => {
        // En mockPedido, estatus es Recibido, cambiémoslo a EnValidacion para que aparezcan botones de validación
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'EnValidacion',
                permisos: {
                    ...mockPedido.permisos,
                    puedeValidar: ['Sucursal'] // Solo Sucursal
                }
            })
        );

        component.ngOnInit();
        tick();
        component.selectedTabIndex = 2; // Tab Validación
        fixture.detectChanges();
        flush();

        // Debe pintar botón Aprobar para Sucursal
        const btnAprobarSucursal = fixture.nativeElement.querySelector('[data-testid="btn-aprobar-Sucursal"]');
        expect(btnAprobarSucursal).not.toBeNull();

        // NO debe pintar botón Aprobar para Ingenieria ni Administracion
        const btnAprobarIng = fixture.nativeElement.querySelector('[data-testid="btn-aprobar-Ingenieria"]');
        expect(btnAprobarIng).toBeNull();

        const btnAprobarAdmin = fixture.nativeElement.querySelector('[data-testid="btn-aprobar-Administracion"]');
        expect(btnAprobarAdmin).toBeNull();
    }));

    it('Recordar_revision_solo_con_areas_pendientes_y_avisa_cuantos_correos_salieron', fakeAsync(() => {
        // En «Recibido» no hay nada que recordar.
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 2;
        fixture.detectChanges();
        flush();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-recordar-revision"]')).toBeNull();

        pedidosServiceSpy.obtenerPorId.and.returnValue(of({ ...mockPedido, estatus: 'EnValidacion' }));
        pedidosServiceSpy.recordarValidacion.and.returnValue(of({ correosEnviados: 3, areasPendientes: ['Sucursal', 'Ingeniería'] }));
        spyOn(Swal, 'fire');
        component.cargarPedido();
        tick();
        fixture.detectChanges();
        flush();

        const boton = fixture.nativeElement.querySelector('[data-testid="btn-recordar-revision"]') as HTMLButtonElement;
        expect(boton).not.toBeNull();
        boton.click();
        tick();

        expect(pedidosServiceSpy.recordarValidacion).toHaveBeenCalledWith(component.pedidoId);
        expect(Swal.fire).toHaveBeenCalledWith(jasmine.objectContaining({
            icon: 'success',
            text: jasmine.stringMatching(/3 correo\(s\).*Sucursal, Ingeniería/)
        }));
        flush();
    }));

    it('Recordar_revision_sin_destinatarios_advierte_asignar_permisos', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(of({ ...mockPedido, estatus: 'EnValidacion' }));
        pedidosServiceSpy.recordarValidacion.and.returnValue(of({ correosEnviados: 0, areasPendientes: ['Sucursal'] }));
        spyOn(Swal, 'fire');
        component.ngOnInit();
        tick();

        component.recordarRevision();
        tick();

        expect(Swal.fire).toHaveBeenCalledWith(jasmine.objectContaining({
            icon: 'warning',
            text: jasmine.stringMatching(/Revisores de pedidos por sucursal/)
        }));
        flush();
    }));

    it('Compras_ligar_la_solicitud_829_la_muestra_y_limpia_el_campo', fakeAsync(() => {
        const solicitud829 = {
            id: 1, idSolicitud: 829, folioOC: 'OC-829', estatus: 'Autorizada', esAprobada: true, estadoPago: 'Anticipo',
            proveedor: 'Proveedor SA', moneda: 'MXN', monto: 1500, fechaRequerida: '2026-12-15T00:00:00', partidas: 3,
            proyectoCliente: null, comentario: null, vinculadoPor: 'vendedor', fechaVinculo: '2026-12-04T18:00:00Z'
        };
        pedidosServiceSpy.vincularSolicitudCompra.and.returnValue(of({ requiereCompraMaterial: true, puedeEditar: true, solicitudes: [solicitud829] }));
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 7; // Compras de material
        fixture.detectChanges();
        flush();

        component.folioSolicitudNueva = 829;
        component.comentarioSolicitudNueva = ' sin material ';
        (fixture.nativeElement.querySelector('[data-testid="btn-vincular-solicitud"]') as HTMLButtonElement).click();
        tick();
        fixture.detectChanges();
        flush();

        expect(pedidosServiceSpy.vincularSolicitudCompra).toHaveBeenCalledWith(component.pedidoId, 829, 'sin material');
        expect(component.folioSolicitudNueva).toBeNull();
        expect(component.pedido?.requiereCompraMaterial).toBeTrue();
        const tabla = fixture.nativeElement.querySelector('[data-testid="tabla-compras"]') as HTMLElement;
        expect(tabla.textContent).toContain('829');
        expect(tabla.textContent).toContain('OC-829');
        expect(tabla.textContent).toContain('Proveedor SA');
        // Con solicitudes ligadas no se puede desmarcar
        expect((fixture.nativeElement.querySelector('[data-testid="chk-requiere-compra"] input') as HTMLInputElement).disabled).toBeTrue();
    }));

    it('Compras_sin_folio_no_llama_al_API', fakeAsync(() => {
        spyOn(Swal, 'fire');
        component.ngOnInit();
        tick();
        component.folioSolicitudNueva = null;

        component.vincularSolicitud();

        expect(pedidosServiceSpy.vincularSolicitudCompra).not.toHaveBeenCalled();
        expect(Swal.fire).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'warning' }));
        flush();
    }));

    it('Rechazar_exige_motivo', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'EnValidacion',
                permisos: {
                    ...mockPedido.permisos,
                    puedeValidar: ['Sucursal']
                }
            })
        );
        component.ngOnInit();
        tick();
        flush();

        // Simulamos que el usuario cancela o no introduce motivo
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: '' } as any));
        component.rechazarArea('Sucursal');
        tick();
        flush();

        expect(pedidosServiceSpy.validarArea).not.toHaveBeenCalled();

        // Ahora simulamos que introduce un motivo válido
        (Swal.fire as jasmine.Spy).and.returnValue(Promise.resolve({ value: 'Falta anexo técnico firmado' } as any));
        pedidosServiceSpy.validarArea.and.returnValue(of({}));
        component.rechazarArea('Sucursal');
        tick();
        flush();

        expect(pedidosServiceSpy.validarArea).toHaveBeenCalledWith(10, 'Sucursal', {
            resultado: 'Rechazada',
            comentario: 'Falta anexo técnico firmado'
        });
    }));

    it('Botones_deshabilitados_en_vuelo', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        // En vuelo de guardado de resumen
        component.guardandoResumen = true;
        component.guardarResumen();
        tick();
        expect(pedidosServiceSpy.actualizar).not.toHaveBeenCalled();

        // En vuelo de envío a validación
        component.enviandoValidacion = true;
        component.enviarAValidacion();
        tick();
        expect(pedidosServiceSpy.enviarValidacion).not.toHaveBeenCalled();
    }));

    // ==================== TAREA F4: EXPEDIENTE Y LIBERACIÓN ====================

    it('Sube_con_tipo_y_comentario', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        const dummyFile = new File(['contenido de prueba'], 'orden-123.pdf', { type: 'application/pdf' });
        component.archivoSeleccionado = dummyFile;
        component.tipoArchivoSeleccionado = 'OrdenCompra';
        component.comentarioArchivo = 'OC sellada por cliente';

        const mockArchivoResp = {
            id: 88,
            tipo: 'OrdenCompra',
            tipoNombre: 'Orden de Compra',
            nombreOriginal: 'orden-123.pdf',
            tamanoBytes: 2048,
            contentType: 'application/pdf',
            subidoPorNombre: 'Juan Carlos',
            fechaSubida: '2026-11-27T10:00:00Z',
            activo: true,
            comentario: 'OC sellada por cliente'
        };

        pedidosServiceSpy.subirArchivo.and.returnValue(of(mockArchivoResp));

        component.subirArchivo();
        tick();
        flush();

        expect(pedidosServiceSpy.subirArchivo).toHaveBeenCalledWith(
            10,
            dummyFile,
            'OrdenCompra',
            'OC sellada por cliente'
        );
        expect(component.subiendoArchivo).toBeFalse();
        expect(component.archivoSeleccionado).toBeNull();
        expect(component.comentarioArchivo).toBe('');
        expect(component.pedido?.archivos?.length).toBe(1);
        expect(component.pedido?.archivos?.[0].id).toBe(88);
    }));

    it('Ojito_abre_el_visor_con_el_archivo_descargado_con_sesion', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();
        const blob = new Blob(['%PDF'], { type: 'application/pdf' });
        pedidosServiceSpy.descargarArchivo.and.returnValue(of(blob));
        pedidosServiceSpy.descargarCotizacionArchivo.and.returnValue(of(blob));
        const abrir = spyOn(TestBed.inject(MatDialog), 'open').and.returnValue({} as any);

        component.verArchivo({ id: 5, nombreOriginal: 'oc.pdf' } as any);
        component.verCotizacionArchivo({ id: 9, nombreOriginal: 'cot.pdf' } as any);

        expect(pedidosServiceSpy.descargarArchivo).toHaveBeenCalledWith(10, 5);
        expect(pedidosServiceSpy.descargarCotizacionArchivo).toHaveBeenCalledWith(10, 9);
        expect(abrir).toHaveBeenCalledTimes(2);
        expect(abrir.calls.first().args[0]).toBe(VisorArchivoDialogComponent);
        expect((abrir.calls.first().args[1] as any).data.nombre).toBe('oc.pdf');
    }));

    it('Descarga_por_blob', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        const mockBlob = new Blob(['datos binarios'], { type: 'application/pdf' });
        pedidosServiceSpy.descargarArchivo.and.returnValue(of(mockBlob));

        const archivoItem = {
            id: 88,
            tipo: 'OrdenCompra',
            tipoNombre: 'Orden de Compra',
            nombreOriginal: 'orden-123.pdf',
            tamanoBytes: 2048,
            contentType: 'application/pdf',
            subidoPorNombre: 'Juan',
            fechaSubida: '2026-11-27T10:00:00Z',
            activo: true
        };

        component.descargarArchivo(archivoItem);
        tick();
        flush();

        expect(pedidosServiceSpy.descargarArchivo).toHaveBeenCalledWith(10, 88);
    }));

    it('Baja_exige_motivo', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        const archivoItem = {
            id: 88,
            tipo: 'OrdenCompra',
            tipoNombre: 'Orden de Compra',
            nombreOriginal: 'orden-123.pdf',
            tamanoBytes: 2048,
            contentType: 'application/pdf',
            subidoPorNombre: 'Juan',
            fechaSubida: '2026-11-27T10:00:00Z',
            activo: true
        };

        // Caso 1: El usuario cancela o no introduce motivo válido
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: '' } as any));
        component.darDeBajaArchivo(archivoItem);
        tick();
        flush();

        expect(pedidosServiceSpy.eliminarArchivo).not.toHaveBeenCalled();
        expect(archivoItem.activo).toBeTrue();

        // Caso 2: El usuario introduce motivo de al menos 10 caracteres
        (Swal.fire as jasmine.Spy).and.returnValue(
            Promise.resolve({ value: 'Archivo reemplazado por error en fecha' } as any)
        );
        pedidosServiceSpy.eliminarArchivo.and.returnValue(of({}));

        component.darDeBajaArchivo(archivoItem);
        tick();
        flush();

        expect(pedidosServiceSpy.eliminarArchivo).toHaveBeenCalledWith(
            10,
            88,
            'Archivo reemplazado por error en fecha'
        );
        expect(archivoItem.activo).toBeFalse();
    }));

    it('Panel_de_respaldo_refleja_las_reglas', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        // Inicial: mockPedido tiene archivos = [], requiereAnticipo = true, tieneContrato = false, estatus = 'Recibido'
        expect(component.tieneRespaldoDocumental).toBeFalse();
        expect(component.cumpleAnticipo).toBeFalse(); // requiere anticipo pero no hay comprobante
        expect(component.cumpleContrato).toBeTrue(); // tieneContrato es false
        expect(component.cumpleCondicionesPago).toBeTrue();
        expect(component.cumpleTipoServicio).toBeTrue();
        expect(component.cumpleEstatusValidado).toBeFalse(); // está en Recibido
        expect(component.reglasRespaldoCumplidas).toBeFalse();
        expect(component.listaFaltantesRespaldo.length).toBeGreaterThan(0);
        // Sin documentos no es un faltante: se libera con justificación.
        expect(component.listaFaltantesRespaldo.some((f) => f.toLowerCase().includes('archivo'))).toBeFalse();

        // Agregamos archivo OrdenCompra
        component.pedido!.archivos = [
            {
                id: 1,
                tipo: 'OrdenCompra',
                tipoNombre: 'Orden de Compra',
                nombreOriginal: 'oc.pdf',
                tamanoBytes: 100,
                contentType: 'application/pdf',
                subidoPorNombre: 'Admin',
                fechaSubida: '2026-11-27T09:00:00Z',
                activo: true
            }
        ];
        expect(component.tieneRespaldoDocumental).toBeTrue();
        expect(component.cumpleAnticipo).toBeFalse();

        // Agregamos archivo ComprobantePago
        component.pedido!.archivos.push({
            id: 2,
            tipo: 'ComprobantePago',
            tipoNombre: 'Comprobante de Pago',
            nombreOriginal: 'pago.pdf',
            tamanoBytes: 100,
            contentType: 'application/pdf',
            subidoPorNombre: 'Admin',
            fechaSubida: '2026-11-27T09:00:00Z',
            activo: true
        });
        expect(component.cumpleAnticipo).toBeTrue();

        // Si marcamos tieneContrato = true
        component.pedido!.tieneContrato = true;
        expect(component.cumpleContrato).toBeFalse();

        // Agregamos Contrato
        component.pedido!.archivos.push({
            id: 3,
            tipo: 'Contrato',
            tipoNombre: 'Contrato',
            nombreOriginal: 'contrato.pdf',
            tamanoBytes: 100,
            contentType: 'application/pdf',
            subidoPorNombre: 'Admin',
            fechaSubida: '2026-11-27T09:00:00Z',
            activo: true
        });
        expect(component.cumpleContrato).toBeTrue();

        // Pasamos estatus a Validado
        component.pedido!.estatus = 'Validado';
        expect(component.cumpleEstatusValidado).toBeTrue();
        expect(component.reglasRespaldoCumplidas).toBeTrue();
        expect(component.listaFaltantesRespaldo.length).toBe(0);
    }));

    function archivoDe(tipo: string, activo = true): PedidoArchivoItem {
        return {
            id: Math.floor(Math.random() * 1000) + 1,
            tipo,
            tipoNombre: tipo,
            nombreOriginal: `${tipo}.pdf`,
            tamanoBytes: 100,
            contentType: 'application/pdf',
            subidoPorNombre: 'Admin',
            fechaSubida: '2026-12-21T09:00:00Z',
            activo
        };
    }

    function montarValidado(archivos: PedidoArchivoItem[], extra: Partial<PedidoDetalle> = {}): void {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...JSON.parse(JSON.stringify(mockPedido)),
                estatus: 'Validado',
                requiereAnticipo: false,
                tieneContrato: false,
                archivos,
                permisos: { ...mockPedido.permisos, puedeLiberar: true },
                ...extra
            })
        );
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 3; // Pestaña «Expediente documental», donde vive el panel de respaldo
        fixture.detectChanges();
        flush();
    }

    it('Cualquier_documento_activo_cuenta_como_respaldo_y_uno_dado_de_baja_no', fakeAsync(() => {
        montarValidado([archivoDe('Otro')]);
        expect(component.tieneRespaldoDocumental).toBeTrue();

        component.pedido!.archivos = [archivoDe('AnexoTecnico')];
        expect(component.tieneRespaldoDocumental).toBeTrue();

        component.pedido!.archivos = [archivoDe('Otro', false)];
        expect(component.tieneRespaldoDocumental).toBeFalse();

        component.pedido!.archivos = [];
        expect(component.tieneRespaldoDocumental).toBeFalse();
    }));

    it('Sin_documentos_el_panel_no_marca_faltante_y_avisa_que_se_pedira_justificacion', fakeAsync(() => {
        montarValidado([]);
        fixture.detectChanges();
        flush();

        expect(component.reglasRespaldoCumplidas).toBeTrue();
        expect(component.listaFaltantesRespaldo).toEqual([]);
        const regla = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="regla-aceptacion"]')!;
        expect(regla.textContent).toContain('justificación');
        expect(regla.querySelector('mat-icon')!.className).toContain('text-amber-500');
    }));

    it('Con_un_documento_la_regla_de_respaldo_sale_en_verde_sin_hablar_de_justificacion', fakeAsync(() => {
        montarValidado([archivoDe('Otro')]);
        fixture.detectChanges();
        flush();

        const regla = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="regla-aceptacion"]')!;
        expect(regla.querySelector('mat-icon')!.className).toContain('text-green-600');
        expect(regla.textContent).not.toContain('se pedirá una justificación');
    }));

    it('Liberar_sin_documentos_pide_la_justificacion_y_la_manda_junto_con_la_instruccion', fakeAsync(() => {
        montarValidado([]);
        const fire = spyOn(Swal, 'fire').and.returnValues(
            Promise.resolve({ value: '  El cliente confirmó por teléfono y la OC llega el viernes.  ' } as any),
            Promise.resolve({ value: 'Iniciar el suministro de inmediato' } as any),
            Promise.resolve({} as any)
        );
        pedidosServiceSpy.liberar.and.returnValue(of({}));

        component.liberarOperacion();
        tick();
        flush();

        expect(fire.calls.argsFor(0)[0]).toEqual(jasmine.objectContaining({ input: 'textarea', title: jasmine.stringContaining('sin respaldo') }));
        expect(fire.calls.argsFor(1)[0]).toEqual(jasmine.objectContaining({ title: 'Liberar pedido a operación' }));
        expect(pedidosServiceSpy.liberar).toHaveBeenCalledOnceWith(10, {
            instruccionInicio: 'Iniciar el suministro de inmediato',
            justificacionSinRespaldo: 'El cliente confirmó por teléfono y la OC llega el viernes.'
        });
    }));

    it('La_justificacion_exige_al_menos_10_caracteres', fakeAsync(() => {
        montarValidado([]);
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: undefined } as any));

        component.liberarOperacion();
        tick();

        const validador = (fire.calls.argsFor(0)[0] as any).inputValidator as (v: string) => string | null;
        expect(validador('corta')).toContain('10 caracteres');
        expect(validador('   ')).toContain('10 caracteres');
        expect(validador('Justificación suficiente')).toBeNull();
    }));

    it('La_justificacion_no_puede_pasar_de_1000_caracteres', fakeAsync(() => {
        montarValidado([]);
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: undefined } as any));

        component.liberarOperacion();
        tick();

        const opciones = fire.calls.argsFor(0)[0] as any;
        expect(opciones.inputAttributes).toEqual(jasmine.objectContaining({ maxlength: '1000' }));
        expect(opciones.inputValidator('a'.repeat(1001))).toContain('1000');
        expect(opciones.inputValidator('a'.repeat(1000))).toBeNull();
    }));

    it('Si_se_cancela_la_justificacion_no_se_libera_nada', fakeAsync(() => {
        montarValidado([]);
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: undefined } as any));

        component.liberarOperacion();
        tick();
        flush();

        expect(fire).toHaveBeenCalledTimes(1);
        expect(pedidosServiceSpy.liberar).not.toHaveBeenCalled();
    }));

    it('Liberar_con_un_documento_no_pide_justificacion_ni_la_manda', fakeAsync(() => {
        montarValidado([archivoDe('Otro')]);
        const fire = spyOn(Swal, 'fire').and.returnValues(
            Promise.resolve({ value: 'Iniciar el suministro de inmediato' } as any),
            Promise.resolve({} as any)
        );
        pedidosServiceSpy.liberar.and.returnValue(of({}));

        component.liberarOperacion();
        tick();
        flush();

        expect(fire.calls.argsFor(0)[0]).toEqual(jasmine.objectContaining({ title: 'Liberar pedido a operación' }));
        expect(pedidosServiceSpy.liberar).toHaveBeenCalledOnceWith(10, { instruccionInicio: 'Iniciar el suministro de inmediato' });
    }));

    it('Con_la_justificacion_ya_dada_no_vuelve_a_preguntarla', fakeAsync(() => {
        montarValidado([]);
        const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({} as any));
        pedidosServiceSpy.liberar.and.returnValue(of({}));

        component.liberarOperacion('Iniciar el suministro de inmediato', ' Por acuerdo con el cliente. ');
        tick();
        flush();

        expect(pedidosServiceSpy.liberar).toHaveBeenCalledOnceWith(10, {
            instruccionInicio: 'Iniciar el suministro de inmediato',
            justificacionSinRespaldo: 'Por acuerdo con el cliente.'
        });
        expect(fire.calls.allArgs().some(([a]) => (a as any).input === 'textarea')).toBeFalse();
    }));

    it('Liberar_muestra_todos_los_faltantes', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'Validado',
                permisos: {
                    ...mockPedido.permisos,
                    puedeLiberar: true
                }
            })
        );
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 3; // Tab Expediente
        fixture.detectChanges();
        flush();

        pedidosServiceSpy.liberar.and.returnValue(
            throwError(() => ({
                status: 409,
                error: {
                    mensaje: 'No se puede liberar el pedido a operación.',
                    faltantes: [
                        'Falta al menos un archivo activo de aceptación.',
                        'El pedido requiere anticipo y no tiene comprobante adjunto.'
                    ]
                }
            }))
        );

        component.liberarOperacion('Iniciar fabricación de tableros de inmediato', 'El cliente confirmó por teléfono.');
        tick();
        fixture.detectChanges();
        flush();

        expect(component.liberandoOperacion).toBeFalse();
        expect(component.faltantesLiberacion.length).toBe(2);
        expect(component.faltantesLiberacion[0]).toContain('archivo activo de aceptación');

        const el = fixture.nativeElement as HTMLElement;
        const alertaFaltantes = el.querySelector('[data-testid="alerta-faltantes-liberacion"]');
        expect(alertaFaltantes).not.toBeNull();
        expect(alertaFaltantes?.textContent).toContain('archivo activo de aceptación');
        expect(alertaFaltantes?.textContent).toContain('comprobante adjunto');
    }));

    it('Archivos_de_la_cotizacion_son_solo_lectura', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                cotizacionArchivos: [
                    {
                        id: 501,
                        version: 1,
                        nombreOriginal: 'cotizacion-firmada.pdf',
                        fechaSubida: '2026-11-25T12:00:00Z'
                    }
                ]
            })
        );
        pedidosServiceSpy.descargarCotizacionArchivo.and.returnValue(
            of(new Blob(['cotizacion'], { type: 'application/pdf' }))
        );

        component.ngOnInit();
        tick();
        component.selectedTabIndex = 3; // Tab Expediente
        fixture.detectChanges();
        flush();

        const el = fixture.nativeElement as HTMLElement;
        const seccionCot = el.querySelector('[data-testid="seccion-cotizacion-archivos"]');
        expect(seccionCot).not.toBeNull();

        const btnDescargarCot = el.querySelector('[data-testid="btn-descargar-cotizacion-archivo"]');
        expect(btnDescargarCot).not.toBeNull();

        // En la sección de cotización NO debe existir ningún botón de dar de baja
        const btnBajaEnCot = seccionCot?.querySelector('[data-testid="btn-baja-archivo"]');
        expect(btnBajaEnCot).toBeNull();

        // Probamos la descarga
        component.descargarCotizacionArchivo(component.pedido!.cotizacionArchivos[0]);
        tick();
        flush();

        expect(pedidosServiceSpy.descargarCotizacionArchivo).toHaveBeenCalledWith(10, 501);
    }));

    it('Selector_de_archivo_del_expediente_muestra_el_nombre_abre_el_explorador_y_permite_repetir', fakeAsync(() => {
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 3; // Expediente documental
        fixture.detectChanges();
        flush();

        const el = fixture.nativeElement as HTMLElement;
        const nombre = () => el.querySelector('[data-testid="nombre-archivo"]')!.textContent!.trim();
        expect(nombre()).toBe('Sin archivo seleccionado');

        const input = el.querySelector('[data-testid="input-archivo"]') as HTMLInputElement;
        const abrir = spyOn(input, 'click');
        (el.querySelector('[data-testid="btn-elegir-archivo"]') as HTMLButtonElement).click();
        expect(abrir).toHaveBeenCalled();

        const elegido = { files: [new File(['x'], 'orden-compra.pdf')], value: 'C:\\fakepath\\orden-compra.pdf' } as any;
        component.onArchivoSeleccionado({ target: elegido });
        fixture.detectChanges();
        flush();

        expect(nombre()).toBe('orden-compra.pdf');
        expect(component.archivoSeleccionado!.name).toBe('orden-compra.pdf');
        expect(elegido.value).toBe(''); // así, tras subirlo, volver a elegir el mismo archivo sí dispara el cambio
    }));

    // ==================== TAREA F5: FACTURACIÓN, SEGUIMIENTO, MODIFICACIONES Y CIERRE ====================

    it('Facturacion_calcula_resumen_y_valida_reglas_de_estatus', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        component.pedido!.montoPedido = 350000;
        component.pedido!.permisos.puedeFacturar = true;
        component.pedido!.facturacion = {
            programado: 300000,
            facturado: 250000,
            cobrado: 100000,
            pendientePorProgramar: 50000,
            filas: [
                {
                    id: 1,
                    concepto: 'Anticipo 30%',
                    fechaProgramada: '2026-11-28',
                    monto: 100000,
                    estatus: 'Cobrada',
                    folioFactura: 'FAC-001',
                    fechaFactura: '2026-11-28',
                    fechaCobro: '2026-11-29'
                },
                {
                    id: 2,
                    concepto: 'Entrega de equipo',
                    fechaProgramada: '2026-12-05',
                    monto: 150000,
                    estatus: 'Facturada',
                    folioFactura: 'FAC-002',
                    fechaFactura: '2026-12-05'
                },
                {
                    id: 3,
                    concepto: 'Finiquito',
                    fechaProgramada: '2026-12-15',
                    monto: 50000,
                    estatus: 'Programada'
                },
                {
                    id: 4,
                    concepto: 'Adicional cancelado',
                    fechaProgramada: '2026-12-20',
                    monto: 20000,
                    estatus: 'Cancelada'
                }
            ]
        };

        expect(component.facturacionProgramado).toBe(300000);
        expect(component.facturacionFacturado).toBe(250000);
        expect(component.facturacionCobrado).toBe(100000);
        expect(component.facturacionPendientePorProgramar).toBe(50000);

        // Transición: Programada -> Facturada (marcarFacturada)
        // El API responde con el RESUMEN completo (totales y todas las filas), no con la fila.
        const resumenTras = (cambio: (f: any) => any): any => {
            const filas = component.pedido!.facturacion.filas.map((f: any) => cambio({ ...f }));
            const vivas = filas.filter((f: any) => f.estatus !== 'Cancelada');
            return {
                programado: vivas.reduce((a: number, f: any) => a + f.monto, 0),
                facturado: vivas.filter((f: any) => f.estatus === 'Facturada' || f.estatus === 'Cobrada').reduce((a: number, f: any) => a + f.monto, 0),
                cobrado: vivas.filter((f: any) => f.estatus === 'Cobrada').reduce((a: number, f: any) => a + f.monto, 0),
                pendientePorProgramar: 0,
                filas
            };
        };
        pedidosServiceSpy.actualizarFacturacionFila.and.returnValue(
            of(resumenTras((f) => (f.id === 3 ? { ...f, estatus: 'Facturada', folioFactura: 'FAC-003', fechaFactura: '2026-12-15' } : f)))
        );
        component.marcarFacturada(component.pedido!.facturacion.filas[2], 'FAC-003', '2026-12-15');
        tick();
        flush();

        expect(pedidosServiceSpy.actualizarFacturacionFila).toHaveBeenCalledWith(
            10,
            3,
            jasmine.objectContaining({
                estatus: 'Facturada',
                folioFactura: 'FAC-003',
                fechaFactura: '2026-12-15'
            })
        );
        expect(component.pedido!.facturacion.filas[2].estatus).toBe('Facturada');
        // «Cobrar» ya no existe: el cobro se confirma con «Pago verificado» (ver más abajo).
        expect((component as any).marcarCobrada).toBeUndefined();
    }));

    it('Programar_factura_reemplaza_el_resumen_con_el_del_API_y_no_agrega_una_fila_fantasma', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();
        component.pedido!.permisos.puedeFacturar = true;
        component.pedido!.montoPedido = 1000;
        const anticipo: any = { id: 1, concepto: 'Anticipo', fechaProgramada: '2026-12-01', monto: 400, estatus: 'Programada' };
        component.pedido!.facturacion = { programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [anticipo] };

        // El API responde con el RESUMEN completo (totales y todas las filas), no con la fila nueva.
        const segunda: any = { id: 2, concepto: 'Segunda', fechaProgramada: '2026-12-15', monto: 300, estatus: 'Programada' };
        pedidosServiceSpy.programarFacturacion.and.returnValue(
            of({ programado: 700, facturado: 0, cobrado: 0, pendientePorProgramar: 300, filas: [anticipo, segunda] } as any)
        );
        component.nuevaFacturacionConcepto = 'Segunda';
        component.nuevaFacturacionFecha = '2026-12-15';
        component.nuevaFacturacionMonto = 300;

        component.programarFactura();
        tick();
        flush();

        expect(pedidosServiceSpy.programarFacturacion).toHaveBeenCalledWith(10, jasmine.objectContaining({ concepto: 'Segunda', fechaProgramada: '2026-12-15', monto: 300 }));
        expect(component.pedido!.facturacion.filas.length).toBe(2);
        expect(component.pedido!.facturacion.filas.every((f: any) => !!f.concepto && f.monto > 0 && !!f.estatus)).toBeTrue();
        expect(component.pedido!.facturacion.programado).toBe(700);
        expect(component.facturacionPendientePorProgramar).toBe(300);
        expect(component.nuevaFacturacionConcepto).toBe('');
    }));

    describe('Pago verificado de los hitos de facturación', () => {
        const comprobante = (): any => ({
            id: 77, tipo: 'ComprobantePago', tipoNombre: 'Comprobante de pago o anticipo', nombreOriginal: 'spei.pdf',
            tamanoBytes: 1024, contentType: 'application/pdf', subidoPorNombre: 'Ana', fechaSubida: '2026-12-21T17:00:00Z',
            activo: true, facturacionId: 1
        });
        const hito = (extra: any = {}): any => ({
            id: 1, concepto: 'Anticipo', fechaProgramada: '2026-12-01', monto: 400, estatus: 'Programada',
            comprobantesPago: [comprobante()], pagoVerificado: false, ...extra
        });
        const resumen = (filas: any[]): any => ({ programado: 0, facturado: 0, cobrado: 0, pendientePorProgramar: 0, filas });

        /** Abre el pedido en la pestaña de Facturación con estos hitos y estos permisos. */
        const montar = (filas: any[], permisos: any, estatus = 'Liberado'): HTMLElement => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(of({
                ...mockPedido,
                estatus,
                facturacion: resumen(filas),
                permisos: { ...mockPedido.permisos, puedeFacturar: false, puedeVerificarPago: false, ...permisos }
            } as any));
            component.ngOnInit();
            tick();
            component.selectedTabIndex = 4; // Facturación
            fixture.detectChanges();
            flush();
            return fixture.nativeElement as HTMLElement;
        };
        const q = (el: HTMLElement, id: string) => el.querySelectorAll(`[data-testid="${id}"]`);

        it('Verificar_pago_confirma_lo_manda_al_API_y_reemplaza_el_resumen', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = hito();
            component.pedido!.facturacion = resumen([f]);
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
            pedidosServiceSpy.verificarPago.and.returnValue(of(resumen([{ ...f, pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen' }])));

            component.verificarPago(f);
            tick();
            flush();

            expect(fire.calls.first().args[0]).toEqual(jasmine.objectContaining({ icon: 'question', showCancelButton: true }));
            expect(pedidosServiceSpy.verificarPago).toHaveBeenCalledWith(10, 1);
            expect(component.pedido!.facturacion.filas[0].pagoVerificado).toBeTrue();
            expect(component.pedido!.facturacion.filas[0].pagoVerificadoPorNombre).toBe('Carmen');
        }));

        it('Verificar_pago_si_se_cancela_el_cuadro_no_manda_nada', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = hito();
            component.pedido!.facturacion = resumen([f]);
            spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: false } as any));

            component.verificarPago(f);
            tick();
            flush();

            expect(pedidosServiceSpy.verificarPago).not.toHaveBeenCalled();
            expect(component.pedido!.facturacion.filas[0].pagoVerificado).toBeFalse();
        }));

        it('Verificar_pago_con_error_del_API_muestra_el_mensaje_y_no_marca_nada', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = hito();
            component.pedido!.facturacion = resumen([f]);
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
            pedidosServiceSpy.verificarPago.and.returnValue(throwError(() => ({ error: { mensaje: 'El pago de este hito ya está verificado.' } })));

            component.verificarPago(f);
            tick();
            flush();

            expect(fire).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'error', text: 'El pago de este hito ya está verificado.' }));
            expect(component.pedido!.facturacion.filas[0].pagoVerificado).toBeFalse();
        }));

        it('Quitar_la_verificacion_confirma_y_reemplaza_el_resumen', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = hito({ pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen' });
            component.pedido!.facturacion = resumen([f]);
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
            pedidosServiceSpy.quitarVerificacionPago.and.returnValue(of(resumen([{ ...f, pagoVerificado: false, pagoVerificadoPorNombre: null }])));

            component.quitarVerificacionPago(f);
            tick();
            flush();

            expect(fire.calls.first().args[0]).toEqual(jasmine.objectContaining({ icon: 'warning', showCancelButton: true }));
            expect(pedidosServiceSpy.quitarVerificacionPago).toHaveBeenCalledWith(10, 1);
            expect(component.pedido!.facturacion.filas[0].pagoVerificado).toBeFalse();
        }));

        it('Quitar_la_verificacion_si_se_cancela_el_cuadro_no_manda_nada', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = hito({ pagoVerificado: true });
            component.pedido!.facturacion = resumen([f]);
            spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: false } as any));

            component.quitarVerificacionPago(f);
            tick();
            flush();

            expect(pedidosServiceSpy.quitarVerificacionPago).not.toHaveBeenCalled();
        }));

        it('El_cobrado_cuenta_pagos_verificados_y_cobradas_sin_duplicar_ni_contar_canceladas', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            component.pedido!.facturacion = resumen([
                hito({ id: 1, monto: 300, pagoVerificado: true }),                         // verificado y aún Programada
                hito({ id: 2, monto: 200, estatus: 'Cobrada', pagoVerificado: true }),      // histórico + verificado: una sola vez
                hito({ id: 3, monto: 50, estatus: 'Cobrada' }),                             // histórico
                hito({ id: 4, monto: 70, estatus: 'Facturada' }),                           // ni verificado ni cobrado
                hito({ id: 5, monto: 900, estatus: 'Cancelada', pagoVerificado: true })     // cancelado: no cuenta
            ]);

            expect(component.facturacionCobrado).toBe(550);
        }));

        it('Quien_verifica_ve_el_boton_solo_en_hitos_con_comprobante_y_sin_verificar', fakeAsync(() => {
            const el = montar([
                hito({ id: 1 }),                                                          // con comprobante, sin verificar → botón
                hito({ id: 2, comprobantesPago: [] }),                                    // sin comprobante → no hay qué verificar
                hito({ id: 3, pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen' }), // ya verificado → solo «quitar»
                hito({ id: 4, estatus: 'Cancelada' })                                     // cancelado → nada
            ], { puedeVerificarPago: true });

            expect(q(el, 'btn-verificar-pago').length).toBe(1);
            expect(q(el, 'btn-quitar-verificacion').length).toBe(1);
        }));

        it('Sin_el_permiso_no_hay_botones_de_verificacion_y_Cobrar_ya_no_existe', fakeAsync(() => {
            const el = montar([
                hito({ id: 1, estatus: 'Facturada', folioFactura: 'FJRQ 940', fechaFactura: '2026-12-21' }),
                hito({ id: 2, pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen' })
            ], { puedeFacturar: true, puedeVerificarPago: false });

            expect(q(el, 'btn-verificar-pago').length).toBe(0);
            expect(q(el, 'btn-quitar-verificacion').length).toBe(0);
            expect(q(el, 'btn-marcar-cobrada').length).toBe(0);
        }));

        it('Un_pedido_cerrado_no_ofrece_verificar_ni_quitar', fakeAsync(() => {
            const el = montar([hito({ id: 1 }), hito({ id: 2, pagoVerificado: true })], { puedeVerificarPago: true }, 'Cerrado');

            expect(q(el, 'btn-verificar-pago').length).toBe(0);
            expect(q(el, 'btn-quitar-verificacion').length).toBe(0);
        }));

        it('El_folio_de_la_factura_lleva_al_Reporte_de_ventas_con_el_folio_y_el_dia_de_la_factura', fakeAsync(() => {
            const el = montar([
                hito({ id: 1, estatus: 'Facturada', folioFactura: 'FJRQ 940', fechaFactura: '2026-12-21T00:00:00Z' }),
                hito({ id: 2, estatus: 'Facturada', folioFactura: 'FJRQ0000000941' }), // sin fecha: solo el folio
                hito({ id: 3 })                                                         // sin folio: no hay a dónde ir
            ], {});

            const enlaces = Array.from(q(el, 'link-folio-factura')) as HTMLAnchorElement[];
            expect(enlaces.length).toBe(2);
            expect(enlaces[0].textContent!.trim()).toBe('FJRQ 940');
            const url0 = new URL(enlaces[0].getAttribute('href')!, 'http://localhost');
            expect(url0.pathname).toBe('/reports/report-venta');
            expect(url0.searchParams.get('folio')).toBe('FJRQ 940');
            expect(url0.searchParams.get('fecha')).toBe('2026-12-21');
            const url1 = new URL(enlaces[1].getAttribute('href')!, 'http://localhost');
            expect(url1.searchParams.get('folio')).toBe('FJRQ0000000941');
            expect(url1.searchParams.has('fecha')).toBeFalse();
        }));

        it('Un_hito_verificado_muestra_la_etiqueta_y_Por_facturar_solo_si_sigue_programado', fakeAsync(() => {
            const el = montar([
                hito({ id: 1, pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen', fechaPagoVerificado: '2026-12-21T17:30:00Z' }),
                hito({ id: 2, estatus: 'Facturada', pagoVerificado: true, pagoVerificadoPorNombre: 'Carmen', fechaPagoVerificado: '2026-12-21T17:30:00Z' }),
                hito({ id: 3 })
            ], {});

            expect(q(el, 'chip-pago-verificado').length).toBe(2);
            expect(q(el, 'chip-por-facturar').length).toBe(1); // solo el verificado que sigue Programada
        }));
    });

    describe('Folio de CONTPAQi y comprobante de pago de la factura', () => {
        const fila = (extra: any = {}): any => ({
            id: 1, concepto: 'Anticipo', fechaProgramada: '2026-12-01', monto: 400, estatus: 'Programada', ...extra
        });
        const comprobante = (extra: any = {}): any => ({
            id: 77, tipo: 'ComprobantePago', tipoNombre: 'Comprobante de pago o anticipo', nombreOriginal: 'spei.pdf',
            tamanoBytes: 1024, contentType: 'application/pdf', subidoPorNombre: 'Ana', fechaSubida: '2026-12-02T10:00:00Z',
            activo: true, facturacionId: 1, ...extra
        });

        it('Programar_manda_el_folio_de_contpaq_recortado_o_null_si_va_vacio', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            component.pedido!.permisos.puedeFacturar = true;
            component.pedido!.montoPedido = 1000;
            component.pedido!.facturacion = { programado: 0, facturado: 0, cobrado: 0, pendientePorProgramar: 1000, filas: [] } as any;
            pedidosServiceSpy.programarFacturacion.and.returnValue(of({ programado: 100, facturado: 0, cobrado: 0, pendientePorProgramar: 900, filas: [] } as any));

            component.nuevaFacturacionConcepto = 'Con folio';
            component.nuevaFacturacionFecha = '2026-12-15';
            component.nuevaFacturacionMonto = 100;
            component.nuevaFacturacionFolioContpaq = '  CP-9  ';
            component.programarFactura();
            tick();
            flush();
            expect(pedidosServiceSpy.programarFacturacion.calls.mostRecent().args[1].folioContpaq).toBe('CP-9');
            expect(component.nuevaFacturacionFolioContpaq).toBe('');

            component.nuevaFacturacionConcepto = 'Sin folio';
            component.nuevaFacturacionFecha = '2026-12-16';
            component.nuevaFacturacionMonto = 100;
            component.programarFactura();
            tick();
            flush();
            expect(pedidosServiceSpy.programarFacturacion.calls.mostRecent().args[1].folioContpaq).toBeNull();
        }));

        it('Facturar_no_exige_folio_de_contpaq_y_no_borra_el_que_ya_habia', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = fila({ folioContpaq: 'CP-1' });
            component.pedido!.facturacion = { programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            pedidosServiceSpy.actualizarFacturacionFila.and.returnValue(of({ programado: 0, facturado: 400, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any));

            component.marcarFacturada(f, 'FAC-1', '2026-12-02');
            tick();
            flush();

            const dto = pedidosServiceSpy.actualizarFacturacionFila.calls.mostRecent().args[2];
            expect(dto.estatus).toBe('Facturada');
            expect(dto.folioContpaq).toBeUndefined(); // sin enviar = el API lo deja como estaba
        }));

        it('Editar_folio_de_contpaq_conserva_estatus_y_fechas_y_manda_el_texto_recortado', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = fila({ estatus: 'Facturada', folioFactura: 'FAC-1', fechaFactura: '2026-12-02' });
            component.pedido!.facturacion = { programado: 0, facturado: 400, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true, value: '  CP-5 ' } as any));
            pedidosServiceSpy.actualizarFacturacionFila.and.returnValue(
                of({ programado: 0, facturado: 400, cobrado: 0, pendientePorProgramar: 600, filas: [{ ...f, folioContpaq: 'CP-5' }] } as any)
            );

            component.editarFolioContpaq(f);
            tick();
            flush();

            expect(pedidosServiceSpy.actualizarFacturacionFila).toHaveBeenCalledWith(10, 1, jasmine.objectContaining({
                estatus: 'Facturada', folioFactura: 'FAC-1', fechaFactura: '2026-12-02', monto: 400, folioContpaq: 'CP-5'
            }));
            expect(component.pedido!.facturacion.filas[0].folioContpaq).toBe('CP-5');
        }));

        it('Editar_folio_de_contpaq_con_texto_vacio_lo_borra_y_cancelar_no_manda_nada', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = fila({ folioContpaq: 'CP-1' });
            component.pedido!.facturacion = { programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            pedidosServiceSpy.actualizarFacturacionFila.and.returnValue(of({ programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [fila()] } as any));

            const fire = spyOn(Swal, 'fire');
            fire.and.returnValue(Promise.resolve({ isConfirmed: false } as any));
            component.editarFolioContpaq(f);
            tick();
            flush();
            expect(pedidosServiceSpy.actualizarFacturacionFila).not.toHaveBeenCalled();

            fire.and.returnValue(Promise.resolve({ isConfirmed: true, value: '' } as any));
            component.editarFolioContpaq(f);
            tick();
            flush();
            expect(pedidosServiceSpy.actualizarFacturacionFila.calls.mostRecent().args[2].folioContpaq).toBe('');
        }));

        it('Adjuntar_comprobante_lo_pone_en_la_fila_y_en_el_expediente', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = fila({ estatus: 'Facturada' });
            component.pedido!.facturacion = { programado: 0, facturado: 400, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            component.pedido!.archivos = [];
            const archivo = new File(['x'], 'spei.pdf', { type: 'application/pdf' });
            const input = { files: [archivo], value: 'C:\\fakepath\\spei.pdf' } as any;
            pedidosServiceSpy.subirComprobantePago.and.returnValue(of(comprobante()));

            component.subirComprobante({ target: input } as any, f);
            tick();
            flush();

            expect(pedidosServiceSpy.subirComprobantePago).toHaveBeenCalledWith(10, 1, archivo);
            expect(f.comprobantesPago.length).toBe(1);
            expect(component.pedido!.archivos!.some((a) => a.id === 77)).toBeTrue();
            expect(component.subiendoComprobanteId).toBeNull();
            expect(input.value).toBe('');
        }));

        it('Adjuntar_comprobante_con_error_del_API_muestra_el_mensaje_y_libera_el_boton', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const f = fila();
            component.pedido!.facturacion = { programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
            pedidosServiceSpy.subirComprobantePago.and.returnValue(throwError(() => ({ error: { mensaje: 'No se puede adjuntar un comprobante a una factura cancelada.' } })));

            component.subirComprobante({ target: { files: [new File(['x'], 'a.pdf')], value: 'a' } } as any, f);
            tick();
            flush();

            expect(fire).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'error', text: 'No se puede adjuntar un comprobante a una factura cancelada.' }));
            expect(component.subiendoComprobanteId).toBeNull();
            expect(f.comprobantesPago).toBeUndefined();
        }));

        it('Quitar_comprobante_pide_motivo_y_lo_saca_de_la_fila_y_del_expediente', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const c = comprobante();
            const f = fila({ estatus: 'Facturada', comprobantesPago: [c] });
            component.pedido!.facturacion = { programado: 0, facturado: 400, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            component.pedido!.archivos = [comprobante()];
            spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: 'Subí el archivo equivocado' } as any));
            pedidosServiceSpy.eliminarArchivo.and.returnValue(of({}));

            component.quitarComprobante(f, c);
            tick();
            flush();

            expect(pedidosServiceSpy.eliminarArchivo).toHaveBeenCalledWith(10, 77, 'Subí el archivo equivocado');
            expect(f.comprobantesPago.length).toBe(0);
            expect(component.pedido!.archivos![0].activo).toBeFalse();
        }));

        it('Quitar_comprobante_cancelado_no_toca_nada', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            const c = comprobante();
            const f = fila({ comprobantesPago: [c] });
            component.pedido!.facturacion = { programado: 400, facturado: 0, cobrado: 0, pendientePorProgramar: 600, filas: [f] } as any;
            spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: undefined } as any));

            component.quitarComprobante(f, c);
            tick();
            flush();

            expect(pedidosServiceSpy.eliminarArchivo).not.toHaveBeenCalled();
            expect(f.comprobantesPago.length).toBe(1);
        }));

        it('Pedido_cerrado_o_cancelado_no_ofrece_adjuntar', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();
            expect(component.pedidoAbierto).toBeTrue();
            component.pedido!.estatus = 'Cerrado';
            expect(component.pedidoAbierto).toBeFalse();
            component.pedido!.estatus = 'Cancelado';
            expect(component.pedidoAbierto).toBeFalse();
        }));
    });

    it('Bitacora_pagina_y_agrega_observacion', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        // Paginado
        component.cargarBitacora(2);
        tick();
        flush();

        expect(pedidosServiceSpy.obtenerBitacora).toHaveBeenCalledWith(10, 2, 10);
        expect(component.bitacoraPage).toBe(2);

        // Agregar observación
        component.nuevaBitacoraTipo = 'Observacion';
        component.nuevaBitacoraTexto = 'Cliente confirma recepción de especificaciones';
        pedidosServiceSpy.agregarBitacora.and.returnValue(
            of({
                id: 99,
                fechaUtc: '2026-11-27T12:00:00Z',
                tipo: 'Observacion',
                usuarioId: 5,
                usuarioNombre: 'Carlos Vendedor',
                resumen: 'Cliente confirma recepción de especificaciones'
            })
        );

        component.agregarNotaBitacora();
        tick();
        flush();

        expect(pedidosServiceSpy.agregarBitacora).toHaveBeenCalledWith(10, {
            tipo: 'Observacion',
            texto: 'Cliente confirma recepción de especificaciones'
        });
        expect(component.nuevaBitacoraTexto).toBe('');
    }));

    it('Cerrar_muestra_faltantes', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'Entregado',
                permisos: {
                    ...mockPedido.permisos,
                    puedeCerrar: true
                }
            })
        );

        component.ngOnInit();
        tick();
        component.selectedTabIndex = 5; // Tab Seguimiento
        fixture.detectChanges();
        flush();

        pedidosServiceSpy.cerrar.and.returnValue(
            throwError(() => ({
                status: 409,
                error: {
                    mensaje: 'No se puede cerrar el pedido.',
                    faltantes: [
                        'Existen hitos de facturación programados pendientes por facturar.',
                        'El monto facturado no cubre el monto total del pedido.'
                    ]
                }
            }))
        );

        component.cerrarPedido('Cierre formal del proyecto tras entrega', true);
        tick();
        fixture.detectChanges();
        flush();

        expect(component.ejecutandoAccionEstatus).toBeFalse();
        expect(component.faltantesCierre.length).toBe(2);
        expect(component.faltantesCierre[0]).toContain('pendientes por facturar');

        const el = fixture.nativeElement as HTMLElement;
        const alertaCierre = el.querySelector('[data-testid="alerta-faltantes-cierre"]');
        expect(alertaCierre).not.toBeNull();
        expect(alertaCierre?.textContent).toContain('pendientes por facturar');
    }));

    it('Cancelar_exige_motivo', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'Recibido',
                permisos: {
                    ...mockPedido.permisos,
                    puedeCancelar: true
                }
            })
        );

        component.ngOnInit();
        tick();
        flush();

        // Caso 1: El usuario no proporciona motivo o cancela
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ value: '' } as any));
        component.cancelarPedido();
        tick();
        flush();

        expect(pedidosServiceSpy.cancelar).not.toHaveBeenCalled();

        // Caso 2: El usuario proporciona motivo válido (>= 10 caracteres)
        (Swal.fire as jasmine.Spy).and.returnValue(
            Promise.resolve({ value: 'Cancelado por solicitud del cliente debido a recorte de presupuesto' } as any)
        );
        pedidosServiceSpy.cancelar.and.returnValue(of({}));

        component.cancelarPedido();
        tick();
        flush();

        expect(pedidosServiceSpy.cancelar).toHaveBeenCalledWith(10, {
            motivo: 'Cancelado por solicitud del cliente debido a recorte de presupuesto'
        });
    }));

    it('Modificacion_aprobar_y_aplicar_actualiza_el_monto', fakeAsync(() => {
        component.ngOnInit();
        tick();
        flush();

        const modItem = {
            id: 201,
            consecutivo: 1,
            descripcion: 'Ampliación de tablero con 2 circuitos adicionales',
            impactoTecnico: 'Requiere interruptores 3x100A',
            impactoEconomico: 50000,
            requiereActualizarCotizacion: false,
            estatus: 'Registrada',
            registradaPorNombre: 'Ing. López',
            fechaRegistro: '2026-11-27T10:00:00Z'
        };
        component.pedido!.montoPedido = 350000;
        component.pedido!.modificaciones = [modItem];

        // Paso 1: Aprobar por el cliente
        pedidosServiceSpy.aprobarModificacionCliente.and.returnValue(of({}));
        component.aprobarModificacion(modItem, 'Minuta de cambio #01 firmada', '2026-11-27');
        tick();
        flush();

        expect(pedidosServiceSpy.aprobarModificacionCliente).toHaveBeenCalledWith(10, 201, {
            referencia: 'Minuta de cambio #01 firmada',
            fecha: '2026-11-27'
        });
        expect(modItem.estatus).toBe('AprobadaPorCliente');

        // Paso 2: Aplicar la modificación
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
        pedidosServiceSpy.aplicarModificacion.and.callFake(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...component.pedido!,
                    montoPedido: 400000
                })
            );
            return of({});
        });

        component.aplicarModificacion(modItem);
        tick();
        flush();

        expect(pedidosServiceSpy.aplicarModificacion).toHaveBeenCalledWith(10, 201);
        expect(modItem.estatus).toBe('Aplicada');
        expect(component.pedido!.montoPedido).toBe(400000);
    }));

    it('Botones_segun_permisos', fakeAsync(() => {
        // Caso 1: permisos = false
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'Entregado',
                permisos: {
                    puedeEditar: false,
                    puedeVerificar: false,
                    puedeValidar: [],
                    puedeLiberar: false,
                    puedeFacturar: false,
                    puedeCerrar: false,
                    puedeCancelar: false
                }
            })
        );
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 4; // Facturación
        fixture.detectChanges();
        flush();

        const el = fixture.nativeElement as HTMLElement;
        const formFacturacion = el.querySelector('[data-testid="form-facturacion"]');
        expect(formFacturacion).toBeNull();

        component.selectedTabIndex = 5; // Seguimiento
        fixture.detectChanges();
        flush();

        const btnCerrar = el.querySelector('[data-testid="btn-cerrar-pedido"]');
        expect(btnCerrar).toBeNull();

        const btnCancelar = el.querySelector('[data-testid="btn-cancelar-pedido"]');
        expect(btnCancelar).toBeNull();

        // Caso 2: permisos = true
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                estatus: 'Entregado',
                permisos: {
                    puedeEditar: true,
                    puedeVerificar: true,
                    puedeValidar: ['Sucursal'],
                    puedeLiberar: true,
                    puedeFacturar: true,
                    puedeCerrar: true,
                    puedeCancelar: true
                }
            })
        );
        component.ngOnInit();
        tick();
        component.selectedTabIndex = 4; // Facturación
        fixture.detectChanges();
        flush();

        const formFacturacion2 = el.querySelector('[data-testid="form-facturacion"]');
        expect(formFacturacion2).not.toBeNull();

        component.selectedTabIndex = 5; // Seguimiento
        fixture.detectChanges();
        flush();

        const btnCerrar2 = el.querySelector('[data-testid="btn-cerrar-pedido"]');
        expect(btnCerrar2).not.toBeNull();

        const btnCancelar2 = el.querySelector('[data-testid="btn-cancelar-pedido"]');
        expect(btnCancelar2).not.toBeNull();
    }));

    it('Fechas_con_menos_0600_y_dias_con_UTC', fakeAsync(() => {
        pedidosServiceSpy.obtenerPorId.and.returnValue(
            of({
                ...mockPedido,
                fechaOC: '2026-11-20',
                facturacion: {
                    programado: 100000,
                    facturado: 100000,
                    cobrado: 0,
                    pendientePorProgramar: 250000,
                    filas: [
                        {
                            id: 1,
                            concepto: 'Entrega inicial',
                            fechaProgramada: '2026-11-28',
                            monto: 100000,
                            estatus: 'Facturada',
                            folioFactura: 'FAC-100',
                            fechaFactura: '2026-11-28'
                        }
                    ]
                }
            })
        );

        // Simulamos bitácora con hora UTC 16:00 (en CDMX -0600 corresponde a 10:00)
        pedidosServiceSpy.obtenerBitacora.and.returnValue(
            of([
                {
                    id: 10,
                    fechaUtc: '2026-11-27T16:00:00Z',
                    tipo: 'Avance',
                    usuarioId: 5,
                    usuarioNombre: 'Carlos',
                    resumen: 'Fabricación al 50%'
                }
            ])
        );

        component.ngOnInit();
        tick();

        // Revisamos en Tab Facturación (fecha solo-día debe formatearse UTC -> 28/11/2026)
        component.selectedTabIndex = 4;
        fixture.detectChanges();
        flush();

        const el = fixture.nativeElement as HTMLElement;
        const tablaFact = el.querySelector('[data-testid="tabla-facturacion"]');
        expect(tablaFact?.textContent).toContain('28/11/2026');

        // Revisamos en Tab Seguimiento (fecha y hora UTC con -0600 -> 27/11/2026 10:00)
        component.selectedTabIndex = 5;
        fixture.detectChanges();
        flush();

        const lineaBitacora = el.querySelector('[data-testid="panel-linea-tiempo-bitacora"]');
        expect(lineaBitacora?.textContent).toContain('27/11/2026 10:00');
    }));

    describe('Datos de facturación (CSF, folio y uso de CFDI)', () => {
        const catalogosContrato = () => ({
            estatus: [],
            tipos: [],
            tiposServicio: [],
            prioridades: [],
            tiposArchivo: [
                { codigo: 'OrdenCompra', nombre: 'Orden de compra del cliente' },
                { codigo: 'ComprobantePago', nombre: 'Comprobante de pago o anticipo' },
                { codigo: 'Contrato', nombre: 'Contrato' },
                { codigo: 'ConstanciaFiscal', nombre: 'Constancia de situación fiscal (CSF)' },
                { codigo: 'CorreoAceptacion', nombre: 'Correo de aceptación' },
                { codigo: 'AnexoTecnico', nombre: 'Anexo técnico' },
                { codigo: 'Otro', nombre: 'Otro documento' }
            ],
            usosCfdi: [
                { codigo: 'G01', nombre: 'Adquisición de mercancías' },
                { codigo: 'G03', nombre: 'Gastos en general' },
                { codigo: 'I08', nombre: 'Otra maquinaria y equipo' }
            ],
            areasValidacion: [],
            puntosVerificacion: [],
            estatusFacturacion: [],
            tiposBitacora: []
        });

        const csfArchivo = (extra: Partial<PedidoArchivoItem> = {}): PedidoArchivoItem => ({
            id: 41,
            tipo: 'ConstanciaFiscal',
            tipoNombre: 'Constancia de situación fiscal (CSF)',
            nombreOriginal: 'CSF-ficticia.pdf',
            tamanoBytes: 175104,
            contentType: 'application/pdf',
            comentario: null,
            subidoPorNombre: 'Usuario Ficticio',
            fechaSubida: '2026-12-22T19:08:00Z',
            activo: true,
            modificacionId: null,
            facturacionId: null,
            ...extra
        });

        it('tieneRespaldoDocumental es falso cuando solo hay una constancia fiscal activa', fakeAsync(() => {
            montarValidado([csfArchivo()]);

            expect(component.tieneRespaldoDocumental).toBeFalse();
        }));

        it('tieneRespaldoDocumental es verdadero con una constancia fiscal y una orden de compra activas', fakeAsync(() => {
            montarValidado([csfArchivo(), archivoDe('OrdenCompra')]);

            expect(component.tieneRespaldoDocumental).toBeTrue();
        }));

        it('liberar con solo una constancia fiscal pide la justificación de liberar sin respaldo', fakeAsync(() => {
            montarValidado([csfArchivo()]);
            const fire = spyOn(Swal, 'fire').and.returnValues(
                Promise.resolve({ value: 'El cliente confirmó por teléfono y la OC llega el viernes.' } as any),
                Promise.resolve({ value: 'Iniciar el suministro de inmediato' } as any),
                Promise.resolve({} as any)
            );
            pedidosServiceSpy.liberar.and.returnValue(of({}));

            component.liberarOperacion();
            tick();
            flush();

            expect(fire.calls.argsFor(0)[0]).toEqual(
                jasmine.objectContaining({ input: 'textarea', title: jasmine.stringContaining('sin respaldo') })
            );
            expect(pedidosServiceSpy.liberar).toHaveBeenCalledOnceWith(10, {
                instruccionInicio: 'Iniciar el suministro de inmediato',
                justificacionSinRespaldo: 'El cliente confirmó por teléfono y la OC llega el viernes.'
            });
        }));

        it('al liberar con solo una constancia el aviso aclara que la constancia no cuenta como respaldo', fakeAsync(() => {
            montarValidado([csfArchivo()]);
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isDismissed: true } as any));

            component.liberarOperacion();
            tick();
            flush();

            expect(fire.calls.argsFor(0)[0]).toEqual(
                jasmine.objectContaining({ inputLabel: jasmine.stringMatching(/constancia.*no cuenta/i) })
            );
        }));

        it('constanciaFiscal devuelve la activa más reciente', fakeAsync(() => {
            const antigua = csfArchivo({
                id: 40,
                nombreOriginal: 'CSF-anterior.pdf',
                fechaSubida: '2026-12-20T10:00:00Z',
                activo: true
            });
            const vigente = csfArchivo({
                id: 41,
                nombreOriginal: 'CSF-ficticia.pdf',
                fechaSubida: '2026-12-22T19:08:00Z',
                activo: true
            });
            const dadaDeBajaMasNueva = csfArchivo({
                id: 42,
                nombreOriginal: 'CSF-baja.pdf',
                fechaSubida: '2026-12-23T12:00:00Z',
                activo: false
            });
            montarValidado([antigua, dadaDeBajaMasNueva, vigente]);

            expect(component.constanciaFiscal?.id).toBe(41);
            expect(component.constanciaFiscal?.nombreOriginal).toBe('CSF-ficticia.pdf');
        }));

        it('constanciaFiscal devuelve null si todas están dadas de baja o no hay ninguna', fakeAsync(() => {
            montarValidado([]);
            expect(component.constanciaFiscal).toBeNull();

            component.pedido!.archivos = [csfArchivo({ activo: false }), archivoDe('OrdenCompra')];
            expect(component.constanciaFiscal).toBeNull();
        }));

        it('poblarDatos carga el uso de CFDI en el formulario', fakeAsync(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    cotizacionFolioContpaq: '2450',
                    usoCfdi: 'G03',
                    usoCfdiNombre: 'Gastos en general'
                })
            );

            component.ngOnInit();
            tick();
            flush();

            expect(component.resumenForm.get('usoCfdi')?.value).toBe('G03');
        }));

        it('guardarResumen envía el código de uso de CFDI elegido', fakeAsync(() => {
            component.ngOnInit();
            tick();
            flush();

            component.resumenForm.patchValue({ usoCfdi: 'G01' });
            pedidosServiceSpy.actualizar.and.returnValue(
                of({
                    ...component.pedido!,
                    usoCfdi: 'G01',
                    usoCfdiNombre: 'Adquisición de mercancías'
                })
            );
            spyOn(Swal, 'fire');

            component.guardarResumen();
            tick();
            flush();

            expect(pedidosServiceSpy.actualizar).toHaveBeenCalledWith(
                10,
                jasmine.objectContaining({ usoCfdi: 'G01' })
            );
        }));

        it('guardarResumen envía cadena vacía cuando se borra el uso de CFDI', fakeAsync(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    usoCfdi: 'G03',
                    usoCfdiNombre: 'Gastos en general'
                })
            );
            component.ngOnInit();
            tick();
            flush();

            component.resumenForm.patchValue({ usoCfdi: '' });
            pedidosServiceSpy.actualizar.and.returnValue(
                of({
                    ...component.pedido!,
                    usoCfdi: null,
                    usoCfdiNombre: null
                })
            );
            spyOn(Swal, 'fire');

            component.guardarResumen();
            tick();
            flush();

            expect(pedidosServiceSpy.actualizar).toHaveBeenCalledWith(
                10,
                jasmine.objectContaining({ usoCfdi: '' })
            );
        }));

        it('el uso de CFDI sigue editable cuando el pedido ya no está en Recibido', fakeAsync(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    estatus: 'Liberado',
                    usoCfdi: 'G03',
                    permisos: { ...mockPedido.permisos, puedeEditar: true }
                })
            );

            component.ngOnInit();
            tick();
            flush();

            expect(component.resumenForm.get('tipoServicio')?.disabled).toBeTrue();
            expect(component.resumenForm.get('usoCfdi')?.enabled).toBeTrue();
        }));

        it('la cabecera muestra el folio de CONTPAQi de la cotización', fakeAsync(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    cotizacionFolioContpaq: '2450'
                })
            );

            component.ngOnInit();
            tick();
            fixture.detectChanges();
            flush();

            const el = fixture.nativeElement as HTMLElement;
            const chip = el.querySelector('[data-testid="chip-folio-contpaq"]');
            expect(chip).not.toBeNull();
            expect(chip?.textContent?.trim()).toBe('CONTPAQ 2450');
            expect(el.querySelector('[data-testid="sin-folio-contpaq"]')).toBeNull();
        }));

        it('la cabecera avisa cuando la cotización no tiene folio de CONTPAQi', fakeAsync(() => {
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    cotizacionFolioContpaq: null
                })
            );

            component.ngOnInit();
            tick();
            fixture.detectChanges();
            flush();

            const el = fixture.nativeElement as HTMLElement;
            expect(el.querySelector('[data-testid="chip-folio-contpaq"]')).toBeNull();
            const aviso = el.querySelector('[data-testid="sin-folio-contpaq"]');
            expect(aviso).not.toBeNull();
            expect(aviso?.textContent).toContain('Sin folio de CONTPAQi');
        }));

        it('el expediente muestra la tarjeta de constancia fiscal como opcional', fakeAsync(() => {
            montarValidado([]);

            const el = fixture.nativeElement as HTMLElement;
            const panel = el.querySelector('[data-testid="panel-campos-destacados"]') as HTMLElement;
            expect(panel).not.toBeNull();
            const campo = panel.querySelector('[data-testid="campo-csf-destacado"]');
            expect(campo).not.toBeNull();
            const tarjeta = campo!.closest('.rounded-xl') as HTMLElement;
            expect(tarjeta.textContent).toContain('Constancia de situación fiscal');
            expect(tarjeta.textContent).toContain('Opcional');
        }));

        it('la tarjeta de constancia fiscal muestra el nombre del archivo vigente', fakeAsync(() => {
            montarValidado([
                csfArchivo({ id: 40, nombreOriginal: 'CSF-vieja.pdf', fechaSubida: '2026-12-20T10:00:00Z' }),
                csfArchivo({ id: 41, nombreOriginal: 'CSF-ficticia.pdf', fechaSubida: '2026-12-22T19:08:00Z' })
            ]);

            const el = fixture.nativeElement as HTMLElement;
            const campo = el.querySelector('[data-testid="campo-csf-destacado"]') as HTMLElement;
            expect(campo.textContent?.trim()).toBe('CSF-ficticia.pdf');
            const tarjeta = campo.closest('.rounded-xl') as HTMLElement;
            expect(tarjeta.textContent).toContain('Estado: Constancia cargada');
        }));

        it('la tarjeta de constancia fiscal dice Sin adjunto cuando no hay constancia', fakeAsync(() => {
            montarValidado([]);

            const el = fixture.nativeElement as HTMLElement;
            const campo = el.querySelector('[data-testid="campo-csf-destacado"]') as HTMLElement;
            expect(campo.textContent?.trim()).toBe('Sin constancia');
            const tarjeta = campo.closest('.rounded-xl') as HTMLElement;
            expect(tarjeta.textContent).toContain('Estado: Sin adjunto');
        }));

        it('la barra Para facturar muestra folio, uso de CFDI y RFC', fakeAsync(() => {
            montarValidado([], {
                cotizacionFolioContpaq: '2450',
                usoCfdi: 'G03',
                usoCfdiNombre: 'Gastos en general',
                rfc: 'CFI010101AAA'
            });

            const el = fixture.nativeElement as HTMLElement;
            const barra = el.querySelector('[data-testid="barra-para-facturar"]') as HTMLElement;
            expect(barra).not.toBeNull();
            expect(barra.textContent).toContain('2450');
            expect(barra.textContent).toContain('G03 · Gastos en general');
            expect(barra.textContent).toContain('CFI010101AAA');
            expect(barra.querySelector('[data-testid="btn-copiar-folio-contpaq-expediente"]')).not.toBeNull();
        }));

        it('la barra Para facturar no ofrece copiar si no hay folio', fakeAsync(() => {
            montarValidado([], {
                cotizacionFolioContpaq: null,
                usoCfdi: null,
                usoCfdiNombre: null,
                rfc: null
            });

            const el = fixture.nativeElement as HTMLElement;
            const barra = el.querySelector('[data-testid="barra-para-facturar"]') as HTMLElement;
            expect(barra).not.toBeNull();
            expect(barra.textContent).toContain('Sin folio');
            expect(barra.textContent).toContain('Sin definir');
            expect(barra.textContent).toContain('Sin RFC');
            expect(barra.textContent).not.toContain('XAXX010101000');
            expect(barra.querySelector('[data-testid="btn-copiar-folio-contpaq-expediente"]')).toBeNull();
        }));

        it('si el portapapeles rechaza la copia no avisa que se copió y muestra el folio para copiarlo a mano', fakeAsync(() => {
            montarValidado([], { cotizacionFolioContpaq: '2450' });
            spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.reject(new Error('denegado')));
            const swalSpy = spyOn(Swal, 'fire');

            const btn = (fixture.nativeElement as HTMLElement).querySelector(
                '[data-testid="btn-copiar-folio-contpaq-expediente"]'
            ) as HTMLButtonElement;
            btn.click();
            tick();
            flush();

            expect(swalSpy).not.toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Folio copiado' }));
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({ icon: 'info', title: 'No se pudo copiar', text: jasmine.stringContaining('2450') })
            );
        }));

        it('si el navegador no tiene portapapeles muestra el folio para copiarlo a mano', fakeAsync(() => {
            montarValidado([], { cotizacionFolioContpaq: '2450' });
            const swalSpy = spyOn(Swal, 'fire');
            Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
            try {
                const btn = (fixture.nativeElement as HTMLElement).querySelector(
                    '[data-testid="btn-copiar-folio-contpaq-expediente"]'
                ) as HTMLButtonElement;
                btn.click();
                tick();
                flush();
            } finally {
                delete (navigator as any).clipboard;
            }

            expect(swalSpy).not.toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Folio copiado' }));
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({ icon: 'info', title: 'No se pudo copiar', text: jasmine.stringContaining('2450') })
            );
        }));

        it('copiar el folio lo escribe en el portapapeles', fakeAsync(() => {
            montarValidado([], { cotizacionFolioContpaq: '2450' });
            const writeSpy = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
            const swalSpy = spyOn(Swal, 'fire');

            const btn = (fixture.nativeElement as HTMLElement).querySelector(
                '[data-testid="btn-copiar-folio-contpaq-expediente"]'
            ) as HTMLButtonElement;
            expect(btn).not.toBeNull();
            btn.click();
            tick();
            flush();

            expect(writeSpy).toHaveBeenCalledOnceWith('2450');
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({
                    toast: true,
                    title: 'Folio copiado',
                    timer: 1500
                })
            );
        }));

        it('el selector de tipo de archivo del expediente incluye la constancia fiscal', fakeAsync(() => {
            pedidosServiceSpy.obtenerCatalogos.and.returnValue(of(catalogosContrato()));
            montarValidado([]);

            const select = (fixture.nativeElement as HTMLElement).querySelector(
                '[data-testid="select-tipo-archivo"]'
            ) as HTMLElement;
            expect(select).not.toBeNull();
            select.click();
            fixture.detectChanges();
            flush();

            const opciones = Array.from(document.querySelectorAll('mat-option')).map((o) =>
                (o.textContent || '').trim()
            );
            expect(opciones).toContain('Constancia de situación fiscal (CSF)');
        }));

        const montarResumen = (extra: Partial<PedidoDetalle> = {}): HTMLElement => {
            pedidosServiceSpy.obtenerCatalogos.and.returnValue(of(catalogosContrato()));
            pedidosServiceSpy.obtenerPorId.and.returnValue(
                of({
                    ...JSON.parse(JSON.stringify(mockPedido)),
                    clienteNombre: 'Cliente Ficticio SA de CV',
                    cotizacionFolioContpaq: '2450',
                    usoCfdi: 'G03',
                    usoCfdiNombre: 'Gastos en general',
                    ...extra
                })
            );
            component.ngOnInit();
            tick();
            component.selectedTabIndex = 0;
            fixture.detectChanges();
            flush();
            return fixture.nativeElement as HTMLElement;
        };

        it('el Resumen ofrece el uso de CFDI con el catálogo del API', fakeAsync(() => {
            const el = montarResumen();

            const seccion = el.querySelector('[data-testid="seccion-datos-facturacion"]') as HTMLElement;
            expect(seccion).not.toBeNull();
            expect(seccion.textContent).toContain('Datos de facturación');

            const select = seccion.querySelector('[data-testid="campo-usoCfdi"]') as HTMLElement;
            expect(select).not.toBeNull();
            select.click();
            fixture.detectChanges();
            flush();

            const opciones = Array.from(document.querySelectorAll('mat-option')).map((o) =>
                (o.textContent || '').trim()
            );
            expect(opciones).toContain('Sin definir');
            expect(opciones).toContain('G01 · Adquisición de mercancías');
            expect(opciones).toContain('G03 · Gastos en general');
            expect(opciones).toContain('I08 · Otra maquinaria y equipo');
        }));

        it('el Resumen muestra el folio de CONTPAQi de la cotización', fakeAsync(() => {
            const el = montarResumen({ cotizacionFolioContpaq: '2450' });

            const folio = el.querySelector('[data-testid="folio-contpaq-resumen"]') as HTMLElement;
            expect(folio).not.toBeNull();
            expect(folio.textContent?.trim()).toBe('2450');

            const btnCopiar = el.querySelector('[data-testid="btn-copiar-folio-contpaq"]') as HTMLButtonElement;
            expect(btnCopiar).not.toBeNull();
            const writeSpy = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
            spyOn(Swal, 'fire');
            btnCopiar.click();
            tick();
            flush();
            expect(writeSpy).toHaveBeenCalledOnceWith('2450');
        }));

        it('el Resumen muestra Sin folio cuando la cotización no lo tiene', fakeAsync(() => {
            const el = montarResumen({ cotizacionFolioContpaq: null });

            const folio = el.querySelector('[data-testid="folio-contpaq-resumen"]') as HTMLElement;
            expect(folio).not.toBeNull();
            expect(folio.textContent?.trim()).toBe('Sin folio');
            expect(el.querySelector('[data-testid="btn-copiar-folio-contpaq"]')).toBeNull();
        }));

        it('el Resumen muestra la constancia vigente con Ver y Descargar', fakeAsync(() => {
            const csf = csfArchivo();
            const el = montarResumen({ archivos: [csf] });

            const seccion = el.querySelector('[data-testid="seccion-datos-facturacion"]') as HTMLElement;
            expect(seccion.textContent).toContain('CSF-ficticia.pdf');
            expect(seccion.textContent).toContain('22/12/2026 13:08');

            const btnVer = seccion.querySelector('[data-testid="btn-ver-csf-resumen"]') as HTMLButtonElement;
            const btnDescargar = seccion.querySelector('[data-testid="btn-descargar-csf-resumen"]') as HTMLButtonElement;
            expect(btnVer).not.toBeNull();
            expect(btnDescargar).not.toBeNull();

            const verSpy = spyOn(component, 'verArchivo');
            const descSpy = spyOn(component, 'descargarArchivo');
            btnVer.click();
            btnDescargar.click();
            expect(verSpy).toHaveBeenCalledOnceWith(csf);
            expect(descSpy).toHaveBeenCalledOnceWith(csf);
        }));

        it('el Resumen ofrece Subir constancia cuando no hay ninguna y Reemplazar cuando ya hay una', fakeAsync(() => {
            const el = montarResumen({ archivos: [] });
            const btn = () => el.querySelector('[data-testid="btn-subir-csf"]') as HTMLButtonElement;
            expect(btn()).not.toBeNull();
            expect(btn().textContent).toContain('Subir constancia');

            component.pedido!.archivos = [csfArchivo()];
            fixture.detectChanges();
            flush();

            expect(btn().textContent).toContain('Reemplazar constancia');
        }));

        it('subir una constancia llama al servicio con el tipo ConstanciaFiscal', fakeAsync(() => {
            montarResumen({ archivos: [] });
            const archivo = new File(['%PDF-1.4'], 'CSF-ficticia.pdf', { type: 'application/pdf' });
            pedidosServiceSpy.subirArchivo.and.returnValue(of(csfArchivo()));
            const swalSpy = spyOn(Swal, 'fire');
            const input = { files: [archivo], value: 'C:\\fakepath\\CSF-ficticia.pdf' } as any;

            component.onConstanciaSeleccionada({ target: input } as any);
            tick();
            flush();

            expect(pedidosServiceSpy.subirArchivo).toHaveBeenCalledOnceWith(10, archivo, 'ConstanciaFiscal', '');
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({ icon: 'success', title: 'Constancia subida' })
            );
            expect(input.value).toBe('');
        }));

        it('subir una constancia la agrega a los archivos del pedido', fakeAsync(() => {
            montarResumen({ archivos: [] });
            const archivo = new File(['%PDF-1.4'], 'CSF-ficticia.pdf', { type: 'application/pdf' });
            const respuesta = csfArchivo();
            pedidosServiceSpy.subirArchivo.and.returnValue(of(respuesta));
            spyOn(Swal, 'fire');

            component.onConstanciaSeleccionada({ target: { files: [archivo], value: '' } } as any);
            tick();
            flush();

            expect(component.pedido!.archivos.length).toBe(1);
            expect(component.pedido!.archivos[0]).toEqual(respuesta);
            expect(component.constanciaFiscal).toEqual(respuesta);
        }));

        it('una constancia con extensión no permitida no llama al servicio', fakeAsync(() => {
            montarResumen({ archivos: [] });
            const archivoInvalido = new File(['hola'], 'CSF-ficticia.docx', {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            });
            const swalSpy = spyOn(Swal, 'fire');

            component.onConstanciaSeleccionada({ target: { files: [archivoInvalido], value: 'a' } } as any);
            tick();
            flush();

            expect(pedidosServiceSpy.subirArchivo).not.toHaveBeenCalled();
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({
                    icon: 'error',
                    text: 'La constancia debe ser PDF o imagen (JPG o PNG) y pesar máximo 10 MB.'
                })
            );
        }));

        it('una constancia de más de 10 MB no llama al servicio', fakeAsync(() => {
            montarResumen({ archivos: [] });
            const archivoGrande = new File(['x'], 'CSF-ficticia.pdf', { type: 'application/pdf' });
            Object.defineProperty(archivoGrande, 'size', { value: 10 * 1024 * 1024 + 1 });
            const swalSpy = spyOn(Swal, 'fire');

            component.onConstanciaSeleccionada({ target: { files: [archivoGrande], value: 'a' } } as any);
            tick();
            flush();

            expect(pedidosServiceSpy.subirArchivo).not.toHaveBeenCalled();
            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({
                    icon: 'error',
                    text: 'La constancia debe ser PDF o imagen (JPG o PNG) y pesar máximo 10 MB.'
                })
            );
        }));

        it('un error del API al subir la constancia muestra el mensaje y no agrega el archivo', fakeAsync(() => {
            montarResumen({ archivos: [] });
            const archivo = new File(['%PDF-1.4'], 'CSF-ficticia.pdf', { type: 'application/pdf' });
            pedidosServiceSpy.subirArchivo.and.returnValue(
                throwError(() => ({ status: 400, error: { mensaje: 'El archivo de constancia está dañado.' } }))
            );
            const swalSpy = spyOn(Swal, 'fire');

            component.onConstanciaSeleccionada({ target: { files: [archivo], value: '' } } as any);
            tick();
            flush();

            expect(swalSpy).toHaveBeenCalledWith(
                jasmine.objectContaining({
                    icon: 'error',
                    text: 'El archivo de constancia está dañado.'
                })
            );
            expect(component.pedido!.archivos.length).toBe(0);
            expect(component.subiendoConstancia).toBeFalse();
        }));

        it('la sección de datos de facturación es de solo lectura en un pedido cerrado', fakeAsync(() => {
            const el = montarResumen({
                estatus: 'Cerrado',
                archivos: [csfArchivo()],
                permisos: { ...mockPedido.permisos, puedeEditar: false }
            });

            const seccion = el.querySelector('[data-testid="seccion-datos-facturacion"]') as HTMLElement;
            expect(seccion).not.toBeNull();
            expect(component.resumenForm.get('usoCfdi')?.disabled).toBeTrue();
            expect(seccion.querySelector('[data-testid="btn-subir-csf"]')).toBeNull();
            expect(seccion.querySelector('[data-testid="input-csf"]')).toBeNull();
            expect(seccion.querySelector('[data-testid="btn-ver-csf-resumen"]')).not.toBeNull();
            expect(seccion.querySelector('[data-testid="btn-descargar-csf-resumen"]')).not.toBeNull();
        }));

        it('el botón de subir constancia se deshabilita mientras envía', fakeAsync(() => {
            const el = montarResumen({ archivos: [] });
            const pendiente = new Subject<PedidoArchivoItem>();
            pedidosServiceSpy.subirArchivo.and.returnValue(pendiente.asObservable());
            spyOn(Swal, 'fire');

            const archivo = new File(['%PDF-1.4'], 'CSF-ficticia.pdf', { type: 'application/pdf' });
            component.onConstanciaSeleccionada({ target: { files: [archivo], value: '' } } as any);
            fixture.detectChanges();

            const btn = el.querySelector('[data-testid="btn-subir-csf"]') as HTMLButtonElement;
            expect(component.subiendoConstancia).toBeTrue();
            expect(btn.disabled).toBeTrue();

            // Un segundo disparo mientras envía se ignora
            component.onConstanciaSeleccionada({ target: { files: [archivo], value: '' } } as any);
            expect(pedidosServiceSpy.subirArchivo).toHaveBeenCalledTimes(1);

            pendiente.next(csfArchivo());
            pendiente.complete();
            tick();
            fixture.detectChanges();
            flush();

            expect(component.subiendoConstancia).toBeFalse();
            expect(btn.disabled).toBeFalse();
        }));
    });
});
