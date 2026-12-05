import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'environments/environment';
import {
  TipoCotizacionSgc,
  CatalogosSgc,
  GuardarCotizacionSgc,
  RespuestaObtenerSgc,
  ResumenSgc,
  ExistenciaMaterial,
  RequerimientoResumen,
  RegistrarRevisionDto,
  RevisionSgc,
  EmitirCotizacionDto,
  EmisionResultado,
  NuevaVersionDto,
  NuevaVersionResultado,
  VersionSgcItem,
  VersionSgcDetalle,
  SeguimientoItemSgc,
  RegistrarSeguimientoDto,
  CierreSgcDto,
  CierreResultado,
  CotizacionArchivoDto,
  FiltroIndicadoresSgc,
  IndicadoresSgc,
  CotizacionOrigen
} from './quotes-products.types';
import { ContpaqiMaterialDto } from 'app/modules/admin/administration/solicitudes-compra/models/solicitud-compra.types';
import { agruparExistencias } from 'app/shared/materiales/existencias.utils';

@Injectable({
  providedIn: 'root'
})
export class QuotesService {
  private apiUrl = `${environment.apiUrl}/CotizacionProductos`;
  private apiUrlCotizacion = `${environment.apiUrl}/Cotizacion`; // Asegúrate de que esto sea correcto


  constructor(private http: HttpClient) { }

  get userInformation(): string {
    return localStorage.getItem("userInformation") ?? "";
  }

  // Obtener todas las cotizaciones con paginación y filtro de fecha
  getQuotes(page: number = 1, size: number = 10, fecha?: string): Observable<any> {
    let params: any = { page, size };
    if (fecha) {
      params.fecha = fecha;
    }
    return this.http.get<any>(this.apiUrl, { params });
  }

  // Listado por rango de fechas de creación (inclusivas): GET listado. El API devuelve { code, message, data, totalCount }.
  // Una fecha vacía deja ese extremo abierto.
  // `tipo` (CS/CT/CE) filtra por tipo SGC; CS incluye además las cotizaciones de CONTPAQ sin capa SGC (informativas). Sin `tipo` trae todo.
  getQuotesPorRango(page: number, size: number, desde?: string | null, hasta?: string | null, tipo?: TipoCotizacionSgc | null, unidadId?: number | null): Observable<any> {
    let params = new HttpParams().set('page', page.toString()).set('size', size.toString());
    if (tipo) {
      params = params.set('tipo', tipo);
    }
    if (desde) {
      params = params.set('desde', desde);
    }
    if (hasta) {
      params = params.set('hasta', hasta);
    }
    if (unidadId !== undefined && unidadId !== null && unidadId !== 0) {
      params = params.set('unidadId', unidadId.toString());
    }
    return this.http.get<any>(`${this.apiUrl}/listado`, { params });
  }

  getKpis(desde?: string | null, hasta?: string | null, unidadId?: number | null): Observable<any> {
    let params = new HttpParams();
    if (desde) {
      params = params.set('desde', desde);
    }
    if (hasta) {
      params = params.set('hasta', hasta);
    }
    if (unidadId !== undefined && unidadId !== null && unidadId !== 0) {
      params = params.set('unidadId', unidadId.toString());
    }
    return this.http.get<any>(`${this.apiUrl}/listado/kpis`, { params });
  }

  getUnidadesDeNegocio(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/Proyecto/unidades-negocio`);
  }

  /** Qué sucursales puede ver el usuario: sin el permiso especial, solo la suya (el API la aplica igual). */
  getAlcanceSucursal(): Observable<{ verTodas: boolean; unidadId: number | null; unidadNombre: string | null }> {
    return this.http.get<any>(`${environment.apiUrl}/CotizacionProductos/alcance-sucursal`);
  }

  iniciarProceso(id: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/iniciar-proceso`, {});
  }

  cambiarEstatusSgc(id: number, dto: { estatus: string; motivo?: string | null; comentario?: string | null }): Observable<RespuestaObtenerSgc> {
    return this.http.post<RespuestaObtenerSgc>(`${this.apiUrl}/${id}/sgc/estatus`, dto);
  }

  // Obtener una cotización por ID
  getQuoteById(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  // Crear o actualizar una cotización
  saveQuote(quote: any): Observable<any> {
    return this.http.post(this.apiUrl, quote);
  }

  // Eliminar una cotización
  deleteQuote(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  buscarProducto(q: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/productos`, {
      params: { q }
    });
  }
  getEstatus(): Observable<any> {
    return this.http.get<any>(`${this.apiUrlCotizacion}/estatus`);
  }

  getHistorial(quoteId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/historial-estatus/${quoteId}`);
  }

  enviarEncuesta(dto: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/enviar-correo`, dto);
  }

  cambiarEstatus(cotizacionProductosId: number, estatus: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/cambiar-estatus`, { cotizacionProductosId, estatus });
  }

  // --- Métodos SGC (SGC-PRO-COM-03) ---

  catalogosSgc(): Observable<CatalogosSgc> {
    return this.http.get<CatalogosSgc>(`${this.apiUrl}/sgc/catalogos`);
  }

  guardarSgc(dto: GuardarCotizacionSgc): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/sgc`, dto);
  }

  obtenerSgc(id: number): Observable<RespuestaObtenerSgc> {
    return this.http.get<RespuestaObtenerSgc>(`${this.apiUrl}/${id}/sgc`);
  }

  resumenSgc(ids: number[]): Observable<ResumenSgc[]> {
    if (!ids || ids.length === 0) {
      return of([]);
    }
    const params = new HttpParams().set('ids', ids.join(','));
    return this.http.get<ResumenSgc[]>(`${this.apiUrl}/sgc-resumen`, { params });
  }

  buscarExistencia(busqueda: string): Observable<ExistenciaMaterial[]> {
    const params = new HttpParams().set('busqueda', busqueda);
    return this.http.get<any>(`${this.apiUrl}/materiales/existencia`, { params }).pipe(
      map(res => agruparExistencias(res))
    );
  }

  importarPorFolio(folio: string): Observable<ContpaqiMaterialDto[]> {
    const params = new HttpParams().set('folio', folio);
    return this.http.get<ContpaqiMaterialDto[]>(`${this.apiUrl}/materiales/importar`, { params });
  }

  requerimientosDisponibles(q?: string): Observable<RequerimientoResumen[]> {
    let params = new HttpParams();
    if (q) {
      params = params.set('q', q);
    }
    return this.http.get<RequerimientoResumen[]>(`${this.apiUrl}/requerimientos-disponibles`, { params });
  }

  enviarRevision(id: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/sgc/enviar-revision`, {});
  }

  volverBorrador(id: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/sgc/volver-borrador`, {});
  }

  registrarRevision(id: number, dto: RegistrarRevisionDto): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/sgc/revisiones`, dto);
  }

  emitir(id: number, dto: EmitirCotizacionDto): Observable<EmisionResultado> {
    return this.http.post<EmisionResultado>(`${this.apiUrl}/${id}/sgc/emitir`, dto);
  }

  nuevaVersion(id: number, dto: NuevaVersionDto): Observable<NuevaVersionResultado> {
    return this.http.post<NuevaVersionResultado>(`${this.apiUrl}/${id}/sgc/nueva-version`, dto);
  }

  revisiones(id: number): Observable<RevisionSgc[]> {
    return this.http.get<RevisionSgc[]>(`${this.apiUrl}/${id}/sgc/revisiones`);
  }

  versiones(id: number): Observable<VersionSgcItem[]> {
    return this.http.get<VersionSgcItem[]>(`${this.apiUrl}/${id}/sgc/versiones`);
  }

  version(id: number, n: number): Observable<VersionSgcDetalle> {
    return this.http.get<VersionSgcDetalle>(`${this.apiUrl}/${id}/sgc/versiones/${n}`);
  }

  seguimientos(id: number): Observable<SeguimientoItemSgc[]> {
    return this.http.get<SeguimientoItemSgc[]>(`${this.apiUrl}/${id}/sgc/seguimientos`);
  }

  registrarSeguimiento(id: number, dto: RegistrarSeguimientoDto): Observable<{ id: number; etapa: string }> {
    return this.http.post<{ id: number; etapa: string }>(`${this.apiUrl}/${id}/sgc/seguimientos`, dto);
  }

  cerrar(id: number, dto: CierreSgcDto): Observable<CierreResultado> {
    return this.http.post<CierreResultado>(`${this.apiUrl}/${id}/sgc/cierre`, dto);
  }

  indicadores(filtro: FiltroIndicadoresSgc): Observable<IndicadoresSgc> {
    let params = new HttpParams()
      .set('desde', filtro.desde)
      .set('hasta', filtro.hasta);
    if (filtro.tipo) {
      params = params.set('tipo', filtro.tipo);
    }
    if (filtro.unidadDeNegocioId !== undefined && filtro.unidadDeNegocioId !== null && filtro.unidadDeNegocioId !== 0) {
      params = params.set('unidadDeNegocioId', filtro.unidadDeNegocioId.toString());
    }
    return this.http.get<IndicadoresSgc>(`${this.apiUrl}/indicadores`, { params });
  }

  origen(id: number): Observable<CotizacionOrigen> {
    return this.http.get<CotizacionOrigen>(`${this.apiUrl}/${id}/origen`);
  }

  getArchivos(id: number): Observable<CotizacionArchivoDto[]> {
    return this.http.get<CotizacionArchivoDto[]>(`${this.apiUrl}/${id}/archivos`);
  }

  subirArchivo(id: number, archivo: File, comentario: string): Observable<CotizacionArchivoDto> {
    const formData = new FormData();
    formData.append('archivo', archivo);
    formData.append('comentario', comentario);
    return this.http.post<CotizacionArchivoDto>(`${this.apiUrl}/${id}/archivos`, formData);
  }

  descargarArchivo(id: number, archivoId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/archivos/${archivoId}/descargar`, {
      responseType: 'blob',
    });
  }

  getIngenieriaTecnicoComercial(desde?: string, hasta?: string, unidadId?: number): Observable<any[]> {
    let params = new HttpParams();
    if (desde) params = params.set('desde', desde);
    if (hasta) params = params.set('hasta', hasta);
    if (unidadId !== undefined && unidadId !== null && unidadId !== 0) {
      params = params.set('unidadId', unidadId.toString());
    }
    return this.http.get<any[]>(`${this.apiUrl}/ingenieria-tecnico-comercial`, { params });
  }

  descargarArchivoIngenieria(idSeguimiento: number, archivoId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/ingenieria-tecnico-comercial/${idSeguimiento}/archivos/${archivoId}/descargar`, {
      responseType: 'blob',
    });
  }
}
