import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';
import {
    Almacen,
    AlmacenPermisos,
    FijarCompromisoRequest,
    FiltroOrdenes,
    OrdenDetalle,
    OrdenResumen,
    PaginaAlmacen,
    RecepcionDetalle,
    RegistrarRecepcionRequest,
    ResultadoCompromiso,
    ResultadoRechazarLinea,
    ResultadoRegistrarRecepcion,
    ResultadoSincronizacion
} from './almacen.types';

@Injectable({
    providedIn: 'root'
})
export class AlmacenService {
    private readonly _http = inject(HttpClient);
    private readonly _api = `${environment.apiUrl}/Almacen`;

    listarOrdenes(filtro: FiltroOrdenes = {}): Observable<PaginaAlmacen<OrdenResumen>> {
        return this._http.get<PaginaAlmacen<OrdenResumen>>(`${this._api}/ordenes`, {
            params: this._queryOrdenes(filtro)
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

    misPermisos(): Observable<AlmacenPermisos> {
        return this._http.get<AlmacenPermisos>(`${this._api}/mis-permisos`);
    }

    catalogoAlmacenes(soloActivos = true): Observable<Almacen[]> {
        return this._http.get<Almacen[]>(`${this._api}/catalogo`, {
            params: new HttpParams().set('soloActivos', String(soloActivos))
        });
    }

    /** Arma query params de GET ordenes omitiendo nulos, vacíos y banderas en false. */
    private _queryOrdenes(filtro: FiltroOrdenes): HttpParams {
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
