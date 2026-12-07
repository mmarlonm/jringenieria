import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

export interface Lead {
  id: number;
  nombreContacto: string;
  empresa: string;
  telefono?: string;
  email?: string;
  fuenteLead: string;
  necesidadInicial: string;
  sucursalQueRecibe: string;
  estatus: string;
  motivoDescarte?: string;
  tipoCliente?: string;
  tipoNecesidad?: string;
  zonaAtencion?: string;
  nivelPrioridad?: string;
  potencialPreliminar?: string;
  idUsuarioAsignado: number;
  usuarioAsignadoNombre?: string;
  requerimientoId?: number;
  requerimientoFolio?: string;
  campana?: string | null;
  fechaRegistro: string;
  fechaCalificacion?: string;
  fechaActualizacion?: string;
}

export interface LeadArchivo {
  id: number;
  leadId: number;
  nombreArchivo: string;
  rutaArchivo: string;
  categoria: string;
  fechaSubida: string;
}

export interface LeadSeguimiento {
  id: number;
  leadId: number;
  fechaContacto: string;
  medioUtilizado: string;
  avanceLogrado: string;
  informacionFaltante?: string;
  proximaAction: string;
  fechaCompromiso?: string;
  idResponsable: number;
  responsableNombre?: string;
  fechaRegistro: string;
}

export interface DistribucionFuenteLead {
  fuente: string;
  cantidad: number;
  porcentaje: number;
}

export interface LeadKpi {
  tasaConversion: number;
  totalLeads: number;
  leadsConvertidos: number;
  tiempoPromedioContactoHoras: number;
  distribucionPorFuente: DistribucionFuenteLead[];
  totalDescartados: number;
  descartadosConMotivo: number;
  porcentajeDescartesConMotivo: number;
}

export interface CreateLeadDto {
  nombreContacto: string;
  empresa: string;
  telefono?: string;
  email?: string;
  fuenteLead: string;
  campana?: string | null;
  necesidadInicial: string;
  sucursalQueRecibe: string;
  idUsuarioAsignado: number;
  fechaRegistro?: string;
}

export interface UpdateLeadDto {
  nombreContacto: string;
  empresa: string;
  telefono?: string;
  email?: string;
  fuenteLead: string;
  campana?: string | null;
  necesidadInicial: string;
  sucursalQueRecibe: string;
  idUsuarioAsignado: number;
  fechaRegistro?: string;
}

export interface ConvertLeadDto {
  tipoCliente: string;
  tipoNecesidad: string;
  zonaAtencion: string;
  nivelPrioridad: string;
  potencialPreliminar: string;
}

export interface DiscardLeadDto {
  motivoDescarte: string;
}

@Injectable({
  providedIn: 'root'
})
export class LeadsService {
  private apiUrl = `${environment.apiUrl}/Leads`;

  constructor(private http: HttpClient) {}

  getLeads(): Observable<Lead[]> {
    return this.http.get<Lead[]>(this.apiUrl);
  }

  getLeadById(id: number): Observable<Lead> {
    return this.http.get<Lead>(`${this.apiUrl}/${id}`);
  }

  createLead(dto: CreateLeadDto): Observable<Lead> {
    return this.http.post<Lead>(this.apiUrl, dto);
  }

  updateLead(id: number, dto: UpdateLeadDto): Observable<Lead> {
    return this.http.put<Lead>(`${this.apiUrl}/${id}`, dto);
  }

  convertLead(id: number, dto: ConvertLeadDto): Observable<Lead> {
    return this.http.post<Lead>(`${this.apiUrl}/${id}/convert`, dto);
  }

  convertirARequerimiento(id: number): Observable<{ requerimientoId: number; folio: string; mensaje?: string }> {
    return this.http.post<{ requerimientoId: number; folio: string; mensaje?: string }>(`${this.apiUrl}/${id}/convertir-a-requerimiento`, {});
  }

  discardLead(id: number, dto: DiscardLeadDto): Observable<Lead> {
    return this.http.post<Lead>(`${this.apiUrl}/${id}/discard`, dto);
  }

  deleteLead(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  // --- Archivos ---
  getArchivosLead(leadId: number): Observable<LeadArchivo[]> {
    return this.http.get<LeadArchivo[]>(`${this.apiUrl}/${leadId}/archivos`);
  }

  subirArchivosLead(leadId: number, categoria: string, archivos: File[]): Observable<LeadArchivo[]> {
    const formData = new FormData();
    formData.append('categoria', categoria);
    archivos.forEach(f => formData.append('archivos', f, f.name));
    return this.http.post<LeadArchivo[]>(`${this.apiUrl}/${leadId}/archivos`, formData);
  }

  descargarArchivoLead(leadId: number, archivoId: number): string {
    return `${this.apiUrl}/${leadId}/archivos/${archivoId}/descargar`;
  }

  eliminarArchivoLead(leadId: number, archivoId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${leadId}/archivos/${archivoId}`);
  }

  // --- Seguimientos (Sección 7.7) ---
  getSeguimientosLead(leadId: number): Observable<LeadSeguimiento[]> {
    return this.http.get<LeadSeguimiento[]>(`${this.apiUrl}/${leadId}/seguimientos`);
  }

  saveSeguimientoLead(leadId: number, dto: any): Observable<LeadSeguimiento> {
    return this.http.post<LeadSeguimiento>(`${this.apiUrl}/${leadId}/seguimientos`, dto);
  }

  deleteSeguimientoLead(leadId: number, id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${leadId}/seguimientos/${id}`);
  }

  // --- Indicadores (Sección 10) ---
  getIndicadoresLeads(): Observable<LeadKpi> {
    return this.http.get<LeadKpi>(`${this.apiUrl}/indicadores`);
  }

  /** Los mismos indicadores, solo con los leads indicados (los que dejan los filtros de la pantalla). */
  getIndicadoresLeadsFiltrados(ids: number[]): Observable<LeadKpi> {
    return this.http.post<LeadKpi>(`${this.apiUrl}/indicadores`, { ids });
  }

  // Get active system users to populate assignment dropdowns
  getUsuarios(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/Usuario`);
  }
}
