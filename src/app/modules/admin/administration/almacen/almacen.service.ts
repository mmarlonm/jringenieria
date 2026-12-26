import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable, catchError, forkJoin, from, map, of, switchMap, throwError } from 'rxjs';
import {
    ActualizarAlmacenRequest,
    AlertasAlmacen,
    Almacen,
    AlmacenPermisos,
    ArchivoEvidencia,
    CambiarEstatusDevolucionRequest,
    CrearAlmacenRequest,
    CrearFacturaDatos,
    Devolucion,
    EquivalenciaCodigo,
    FacturaDetalle,
    FacturaPropuesta,
    FacturaResumen,
    FijarCompromisoRequest,
    FiltroBackOrders,
    FiltroDevoluciones,
    FiltroEquivalencias,
    FiltroFacturas,
    FiltroOrdenes,
    FiltroPendientesReflejar,
    ImportacionOcResultado,
    LigarFacturaRequest,
    OrdenDetalle,
    OrdenResumen,
    PaginaAlmacen,
    PendienteReflejar,
    RecepcionDetalle,
    RegistrarDevolucionRequest,
    RegistrarRecepcionRequest,
    ResultadoBackOrders,
    ResultadoCompromiso,
    ResultadoRechazarLinea,
    ResultadoRegistrarRecepcion,
    ResultadoSincronizacion,
    VerificacionContpaq
} from './almacen.types';

@Injectable({
    providedIn: 'root'
})
export class AlmacenService {
    private readonly _http = inject(HttpClient);
    private readonly _api = `${environment.apiUrl}/Almacen`;

    listarOrdenes(filtro: FiltroOrdenes = {}): Observable<PaginaAlmacen<OrdenResumen>> {
        return this._http.get<PaginaAlmacen<OrdenResumen>>(`${this._api}/ordenes`, {
            params: this._query(filtro)
        });
    }

    obtenerOrden(idSolicitud: number): Observable<OrdenDetalle> {
        return this._http.get<OrdenDetalle>(`${this._api}/ordenes/${idSolicitud}`);
    }

    sincronizarPartidas(idSolicitud: number): Observable<ResultadoSincronizacion> {
        return this._http.post<ResultadoSincronizacion>(
            `${this._api}/ordenes/${idSolicitud}/sincronizar-partidas`,
            null
        );
    }

    /** Trae a Almacén las OC pendientes de CONTPAQi de los últimos `dias` días (`null` = el API usa 90). */
    importarOcContpaqi(dias: number | null): Observable<ImportacionOcResultado> {
        return this._http.post<ImportacionOcResultado>(`${this._api}/ordenes/importar-contpaqi`, { dias });
    }

    fijarCompromiso(idSolicitud: number, cuerpo: FijarCompromisoRequest): Observable<ResultadoCompromiso> {
        return this._http.put<ResultadoCompromiso>(
            `${this._api}/ordenes/${idSolicitud}/compromiso`,
            cuerpo
        );
    }

    cerrarSaldo(idSolicitud: number, idOcPartida: number, motivo: string): Observable<OrdenDetalle> {
        return this._http.post<OrdenDetalle>(
            `${this._api}/ordenes/${idSolicitud}/partidas/${idOcPartida}/cerrar-saldo`,
            { motivo }
        );
    }

    reabrirSaldo(idSolicitud: number, idOcPartida: number): Observable<OrdenDetalle> {
        return this._http.delete<OrdenDetalle>(
            `${this._api}/ordenes/${idSolicitud}/partidas/${idOcPartida}/cerrar-saldo`
        );
    }

    registrarRecepcion(idSolicitud: number, cuerpo: RegistrarRecepcionRequest): Observable<ResultadoRegistrarRecepcion> {
        return this._http.post<ResultadoRegistrarRecepcion>(
            `${this._api}/ordenes/${idSolicitud}/recepciones`,
            cuerpo
        );
    }

    obtenerRecepcion(idRecepcion: number): Observable<RecepcionDetalle> {
        return this._http.get<RecepcionDetalle>(`${this._api}/recepciones/${idRecepcion}`);
    }

    anularRecepcion(idRecepcion: number, motivo: string): Observable<OrdenDetalle> {
        return this._http.post<OrdenDetalle>(
            `${this._api}/recepciones/${idRecepcion}/anular`,
            { motivo }
        );
    }

    autorizarLinea(idRecepcionPartida: number, comentario?: string | null): Observable<OrdenDetalle> {
        const cuerpo = comentario !== undefined ? { comentario } : {};
        return this._http.post<OrdenDetalle>(
            `${this._api}/recepciones/partidas/${idRecepcionPartida}/autorizar`,
            cuerpo
        );
    }

    rechazarLinea(idRecepcionPartida: number, motivo: string): Observable<ResultadoRechazarLinea> {
        return this._http.post<ResultadoRechazarLinea>(
            `${this._api}/recepciones/partidas/${idRecepcionPartida}/rechazar`,
            { motivo }
        );
    }

    // ── Devoluciones (contrato §6) ─────────────────────────────────────────

    listarDevoluciones(filtro: FiltroDevoluciones = {}): Observable<PaginaAlmacen<Devolucion>> {
        return this._http.get<PaginaAlmacen<Devolucion>>(`${this._api}/devoluciones`, {
            params: this._query(filtro)
        });
    }

    obtenerDevolucion(idDevolucion: number): Observable<Devolucion> {
        return this._http.get<Devolucion>(`${this._api}/devoluciones/${idDevolucion}`);
    }

    registrarDevolucion(cuerpo: RegistrarDevolucionRequest): Observable<Devolucion> {
        return this._http.post<Devolucion>(`${this._api}/devoluciones`, cuerpo);
    }

    cambiarEstatusDevolucion(idDevolucion: number, cuerpo: CambiarEstatusDevolucionRequest): Observable<Devolucion> {
        return this._http.put<Devolucion>(`${this._api}/devoluciones/${idDevolucion}/estatus`, cuerpo);
    }

    // ── Reflejado en CONTPAQi (contrato §5 y §7) ───────────────────────────

    listarPendientesReflejar(filtro: FiltroPendientesReflejar = {}): Observable<PendienteReflejar[]> {
        return this._http.get<PendienteReflejar[]>(`${this._api}/pendientes-reflejar`, {
            params: this._query(filtro)
        });
    }

    marcarReflejado(idRecepcion: number, folioContpaq?: string | null): Observable<RecepcionDetalle> {
        const cuerpo = folioContpaq ? { folioContpaq } : {};
        return this._http.post<RecepcionDetalle>(`${this._api}/recepciones/${idRecepcion}/reflejado`, cuerpo);
    }

    desmarcarReflejado(idRecepcion: number): Observable<RecepcionDetalle> {
        return this._http.delete<RecepcionDetalle>(`${this._api}/recepciones/${idRecepcion}/reflejado`);
    }

    // ── Evidencia de recepciones ───────────────────────────────────────────

    listarArchivos(idRecepcion: number): Observable<ArchivoEvidencia[]> {
        return this._http.get<ArchivoEvidencia[]>(`${this._api}/recepciones/${idRecepcion}/archivos`);
    }

    subirArchivo(idRecepcion: number, archivo: File): Observable<{ nombre: string }> {
        const cuerpo = new FormData();
        cuerpo.append('archivo', archivo, archivo.name);
        return this._http.post<{ nombre: string }>(`${this._api}/recepciones/${idRecepcion}/archivos`, cuerpo);
    }

    /** Baja el archivo como blob: la descarga por URL directa no lleva la sesión. */
    descargarArchivo(idRecepcion: number, nombre: string): Observable<Blob> {
        return this._http
            .get(`${this._api}/recepciones/${idRecepcion}/archivos/${encodeURIComponent(nombre)}`, {
                responseType: 'blob'
            })
            .pipe(catchError((err: unknown) => from(errorBlobAObjeto(err)).pipe(switchMap((e) => throwError(() => e)))));
    }

    eliminarArchivo(idRecepcion: number, nombre: string): Observable<void> {
        return this._http.delete<void>(`${this._api}/recepciones/${idRecepcion}/archivos/${encodeURIComponent(nombre)}`);
    }

    /** Conteos del tablero de alertas; `sucursal` filtra por la de la solicitud. */
    obtenerAlertas(sucursal?: string | null): Observable<AlertasAlmacen> {
        return this._http.get<AlertasAlmacen>(`${this._api}/alertas`, { params: this._query({ sucursal }) });
    }

    // ── Back Orders ────────────────────────────────────────────────────────

    /** Partidas que faltan por llegar. Por omisión excluye las completas; más de 5 000 filas responde 422. */
    listarBackOrders(filtro: FiltroBackOrders = {}): Observable<ResultadoBackOrders> {
        return this._http.get<ResultadoBackOrders>(`${this._api}/back-orders`, {
            params: this._query(filtro)
        });
    }

    misPermisos(): Observable<AlmacenPermisos> {
        return this._http.get<AlmacenPermisos>(`${this._api}/mis-permisos`);
    }

    catalogoAlmacenes(soloActivos = true): Observable<Almacen[]> {
        return this._http.get<Almacen[]>(`${this._api}/catalogo`, {
            params: new HttpParams().set('soloActivos', String(soloActivos))
        });
    }

    /**
     * Sucursales para los filtros: las del catálogo y las de TODAS las OC de Almacén (no solo las de la página que se ve:
     * una sucursal con OC viejas quedaba fuera del filtro). Si un origen falla (o el API aún no trae la ruta) sigue con el otro.
     */
    sucursalesAlmacen(): Observable<string[]> {
        const delCatalogo = this.catalogoAlmacenes(true).pipe(
            map((almacenes) => almacenes.flatMap((a) => (a.sucursal ? [a.sucursal] : []))),
            catchError(() => of([] as string[]))
        );
        const deLasOrdenes = this._http
            .get<string[]>(`${this._api}/ordenes/sucursales`)
            .pipe(catchError(() => of([] as string[])));
        return forkJoin([delCatalogo, deLasOrdenes]).pipe(map(([catalogo, ordenes]) => [...catalogo, ...ordenes]));
    }

    crearAlmacen(cuerpo: CrearAlmacenRequest): Observable<Almacen> {
        return this._http.post<Almacen>(`${this._api}/catalogo`, cuerpo);
    }

    actualizarAlmacen(idAlmacen: number, cuerpo: ActualizarAlmacenRequest): Observable<Almacen> {
        return this._http.put<Almacen>(`${this._api}/catalogo/${idAlmacen}`, cuerpo);
    }

    // ── Facturas de proveedores — Fase 2a (contrato v1.0, §4–§6) ──────────

    facturasDeOrden(idSolicitud: number): Observable<FacturaResumen[]> {
        return this._http.get<FacturaResumen[]>(`${this._api}/ordenes/${idSolicitud}/facturas`);
    }

    listarFacturas(filtro: FiltroFacturas = {}): Observable<PaginaAlmacen<FacturaResumen>> {
        return this._http.get<PaginaAlmacen<FacturaResumen>>(`${this._api}/facturas`, {
            params: this._query(filtro)
        });
    }

    obtenerFactura(idFactura: number): Observable<FacturaDetalle> {
        return this._http.get<FacturaDetalle>(`${this._api}/facturas/${idFactura}`);
    }

    propuestaFactura(idSolicitud: number, xml: File): Observable<FacturaPropuesta> {
        const cuerpo = new FormData();
        cuerpo.append('xml', xml, xml.name);
        return this._http.post<FacturaPropuesta>(`${this._api}/ordenes/${idSolicitud}/facturas/propuesta`, cuerpo);
    }

    crearFactura(
        idSolicitud: number,
        xml: File,
        pdf: File | null,
        datos: CrearFacturaDatos
    ): Observable<FacturaDetalle> {
        const cuerpo = new FormData();
        cuerpo.append('xml', xml, xml.name);
        if (pdf !== null) {
            cuerpo.append('pdf', pdf, pdf.name);
        }
        cuerpo.append('datos', JSON.stringify(datos));
        return this._http.post<FacturaDetalle>(`${this._api}/ordenes/${idSolicitud}/facturas`, cuerpo);
    }

    ligarFactura(
        idSolicitud: number,
        idFactura: number,
        cuerpo: LigarFacturaRequest
    ): Observable<FacturaDetalle> {
        return this._http.post<FacturaDetalle>(
            `${this._api}/ordenes/${idSolicitud}/facturas/${idFactura}/ligas`,
            cuerpo
        );
    }

    desligarFactura(idSolicitud: number, idFactura: number): Observable<FacturaDetalle> {
        return this._http.delete<FacturaDetalle>(
            `${this._api}/ordenes/${idSolicitud}/facturas/${idFactura}/ligas`
        );
    }

    aceptarDiferencias(
        idFactura: number,
        motivo: string,
        idSolicitud: number | null = null
    ): Observable<FacturaDetalle> {
        return this._http.post<FacturaDetalle>(`${this._api}/facturas/${idFactura}/aceptar-diferencias`, {
            motivo,
            idSolicitud
        });
    }

    anularFactura(idFactura: number, motivo: string): Observable<FacturaDetalle> {
        return this._http.post<FacturaDetalle>(`${this._api}/facturas/${idFactura}/anular`, { motivo });
    }

    /** Descarga el XML o PDF como blob: la ruta exige sesión. */
    descargarFactura(idFactura: number, tipo: 'xml' | 'pdf'): Observable<Blob> {
        return this._http
            .get(`${this._api}/facturas/${idFactura}/${tipo}`, { responseType: 'blob' })
            .pipe(catchError((err: unknown) => from(errorBlobAObjeto(err)).pipe(switchMap((e) => throwError(() => e)))));
    }

    verificarContpaq(idFactura: number): Observable<VerificacionContpaq> {
        return this._http.get<VerificacionContpaq>(`${this._api}/facturas/${idFactura}/contpaq`);
    }

    listarEquivalencias(filtro: FiltroEquivalencias = {}): Observable<PaginaAlmacen<EquivalenciaCodigo>> {
        return this._http.get<PaginaAlmacen<EquivalenciaCodigo>>(`${this._api}/equivalencias`, {
            params: this._query(filtro)
        });
    }

    borrarEquivalencia(idEquivalencia: number): Observable<void> {
        return this._http.delete<void>(`${this._api}/equivalencias/${idEquivalencia}`);
    }

    /** Arma query params de un GET omitiendo nulos, vacíos y banderas en false. */
    private _query(filtro: object): HttpParams {
        let params = new HttpParams();
        for (const [clave, valor] of Object.entries(filtro)) {
            if (valor === null || valor === undefined || valor === false) {
                continue;
            }
            if (typeof valor === 'string') {
                const limpio = valor.trim();
                if (limpio !== '') {
                    params = params.set(clave, limpio);
                }
                continue;
            }
            params = params.set(clave, String(valor));
        }
        return params;
    }
}

/**
 * Con `responseType: 'blob'` el cuerpo de un error también llega como Blob y se pierde el `mensaje` del API.
 * Se lee como JSON y se devuelve el mismo error con el cuerpo ya convertido; si no es JSON, queda sin cuerpo.
 */
async function errorBlobAObjeto(err: unknown): Promise<unknown> {
    if (!(err instanceof HttpErrorResponse) || !(err.error instanceof Blob)) {
        return err;
    }
    let cuerpo: unknown = null;
    try {
        cuerpo = JSON.parse(await err.error.text());
    } catch {
        cuerpo = null;
    }
    return new HttpErrorResponse({
        error: cuerpo,
        headers: err.headers,
        status: err.status,
        statusText: err.statusText,
        url: err.url ?? undefined
    });
}
