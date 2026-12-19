import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreatePatientRequest,
  DashboardResponse,
  InventoryItem,
  LabOrder,
  PagedResponse,
  Patient,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'https://localhost:7261/api/v1';

  searchPatients(branchId = 1, search = '', pageNumber = 1, pageSize = 20): Observable<PagedResponse<Patient>> {
    let params = new HttpParams()
      .set('branchId', branchId)
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);
    if (search) params = params.set('search', search);
    return this.http.get<PagedResponse<Patient>>(`${this.baseUrl}/patients`, { params });
  }

  getPatient(id: number, branchId = 1): Observable<Patient> {
    return this.http.get<Patient>(`${this.baseUrl}/patients/${id}`, {
      params: { branchId },
    });
  }

  createPatient(request: CreatePatientRequest): Observable<Patient> {
    return this.http.post<Patient>(`${this.baseUrl}/patients`, request);
  }

  getDashboard(branchId = 1): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>(`${this.baseUrl}/dashboard/summary`, {
      params: { branchId },
    });
  }

  getOrders(branchId = 1, status = ''): Observable<LabOrder[]> {
    let params = new HttpParams().set('branchId', branchId);
    if (status) params = params.set('status', status);
    return this.http.get<LabOrder[]>(`${this.baseUrl}/orders`, { params });
  }

  getInventory(branchId = 1): Observable<InventoryItem[]> {
    return this.http.get<InventoryItem[]>(`${this.baseUrl}/inventory/items`, {
      params: { branchId },
    });
  }

  getAuditLogs(branchId = 1): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.baseUrl}/audit/logs`, {
      params: { branchId, pageSize: 25 },
    });
  }
}
