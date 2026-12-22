import { TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NotificationsService } from './notifications.service';
import { AvisosEscritorioService } from './avisos-escritorio.service';

/** JWT de prueba con la fecha de vencimiento indicada (segundos). */
const token = (exp: number) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.y`;

describe('NotificationsService', () => {
  let service: NotificationsService;
  let httpMock: HttpTestingController;
  let avisos: jasmine.SpyObj<AvisosEscritorioService>;
  const guardado = { user: localStorage.getItem('userInformation'), token: localStorage.getItem('accessToken'), hoy: localStorage.getItem('notificacionesHoy') };

  const restaurar = (k: string, v: string | null) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v));

  beforeEach(() => {
    // sin sesión al crear el servicio: la carga inicial no pide nada
    localStorage.removeItem('userInformation');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('notificacionesHoy');
    avisos = jasmine.createSpyObj<AvisosEscritorioService>('AvisosEscritorioService', ['avisar']);
    avisos.avisar.and.resolveTo();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [NotificationsService, { provide: AvisosEscritorioService, useValue: avisos }],
    });
    service = TestBed.inject(NotificationsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    restaurar('userInformation', guardado.user);
    restaurar('accessToken', guardado.token);
    restaurar('notificacionesHoy', guardado.hoy);
  });

  it('Lo_que_llega_por_el_hub_suena_y_va_a_Windows', () => {
    const n = { id: 'chat-5-1', title: 'Nuevo mensaje', description: 'Hola', time: '2026-12-04T10:00:00Z', read: false, view: true, tipo: 'Chat' };
    service.pushNotification(n);
    expect(avisos.avisar).toHaveBeenCalledWith([n]);
  });

  it('Al_revisar_las_pendientes_avisa_las_nuevas_menos_las_de_chat_que_ya_sonaron_por_el_hub', () => {
    service.getPendingNotifications(5).subscribe();
    httpMock.expectOne((r) => r.url.endsWith('/Tareas/mis-notificaciones-pendientes/5')).flush([
      { id: 11, tipo: 'Pedido', referenciaId: 3, mensaje: 'Falta tu revisión', fecha: '2026-12-04T10:00:00' },
      { id: 12, tipo: 'Chat', referenciaId: 8, mensaje: 'Hola', fecha: '2026-12-04T10:00:00' }
    ]);
    const [lista, sembrar] = avisos.avisar.calls.mostRecent().args;
    expect(lista.map((n) => n.id)).toEqual(['11']);
    expect(lista[0].link).toBe('/crm/pedidos/3');
    expect(sembrar).toBeTrue();
  });

  it('Revisa_las_pendientes_cada_minuto_y_no_pregunta_con_el_token_vencido', fakeAsync(() => {
    localStorage.setItem('userInformation', JSON.stringify({ usuario: { id: 5 } }));
    localStorage.setItem('accessToken', token(4102444800)); // 2100
    service.iniciarRevisionPeriodica();
    service.iniciarRevisionPeriodica(); // la segunda llamada no arranca otra revisión

    tick(NotificationsService.REVISAR_CADA_MS - 1);
    httpMock.expectNone((r) => r.url.includes('mis-notificaciones-pendientes'));
    tick(1);
    httpMock.expectOne((r) => r.url.endsWith('/mis-notificaciones-pendientes/5')).flush([]);

    localStorage.setItem('accessToken', token(1000)); // vencido: un 401 cerraría la sesión
    tick(NotificationsService.REVISAR_CADA_MS);
    httpMock.expectNone((r) => r.url.includes('mis-notificaciones-pendientes'));
    discardPeriodicTasks();
  }));

  it('Las_notificaciones_Cotizacion1_a_5_de_ingenieria_siguen_igual', () => {
    const enlace = (tipo: string) => (service as any).enlaceDe({ tipo, referenciaId: 10 });

    expect(enlace('Cotizacion1')).toBe('/engineering/solicitud-cliente');
    expect(enlace('Cotizacion2')).toBe('/engineering/levantamiento-tecnico');
    expect(enlace('Cotizacion3')).toBe('/engineering/diseno-calculo');
    expect(enlace('Cotizacion4')).toBe('/engineering/presupuesto-tecnico');
    expect(enlace('Cotizacion5')).toBe('/engineering/propuesta-tecnico-comercial');
  });

  it('Una_alarma_de_prospecto_abre_la_ficha_del_prospecto', () => {
    const enlace = (service as any).enlaceDe({ tipo: 'Prospecto', referenciaId: 17 });
    expect(enlace).toBe('/crm/catalogo-prospectos/17');
  });

  it('Un_pendiente_del_chat_abre_el_chat_en_la_pestana_de_pendientes', () => {
    const enlace = (service as any).enlaceDe({ tipo: 'ChatPendiente', referenciaId: 4 });
    expect(enlace).toBe('/chat?c=4&p=1');
  });

  it('Una_notificacion_CotProducto_navega_al_detalle_de_la_cotizacion', () => {
    const enlace = (service as any).enlaceDe({ tipo: 'CotProducto', referenciaId: 42 });
    expect(enlace).toBe('/dashboards/quote-products/42');
  });

  it('Un_aviso_de_Almacen_abre_el_detalle_de_la_orden_de_compra', () => {
    const enlace = (service as any).enlaceDe({ tipo: 'Almacen', referenciaId: 1234 });
    expect(enlace).toBe('/administration/almacen/orden/1234');
  });
});
