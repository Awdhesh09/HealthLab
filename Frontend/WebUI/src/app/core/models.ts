export interface Patient {
  patientId: number;
  branchId: number;
  medicalRecordNumber: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  dateOfBirth: string;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
}

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
}

export interface CreatePatientRequest {
  branchId: number;
  medicalRecordNumber: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  dateOfBirth: string;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface LabOrder {
  orderId: number;
  branchId: number;
  patientId: number;
  physicianId?: number | null;
  accessionNumber: string;
  status: string;
  priority: string;
  clinicalNotes?: string | null;
  orderedAtUtc: string;
}

export interface DashboardResponse {
  summary: Record<string, number>;
  orderStatuses: Array<Record<string, number>>;
}

export interface InventoryItem {
  inventoryItemId: number;
  branchId: number;
  sku: string;
  itemName: string;
  itemType: string;
  unit: string;
  reorderLevel: number;
  isActive: boolean;
}
