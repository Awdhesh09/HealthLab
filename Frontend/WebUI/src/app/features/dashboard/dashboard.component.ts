import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { DashboardResponse, LabOrder } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  private readonly api = inject(ApiService);
  protected readonly dashboard = signal<DashboardResponse | null>(null);
  protected readonly orders = signal<LabOrder[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.api.getDashboard().subscribe({
      next: value => {
        this.dashboard.set(value);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load dashboard data. Verify the API is running.');
        this.loading.set(false);
      },
    });

    this.api.getOrders().subscribe({
      next: value => this.orders.set(value),
      error: () => this.orders.set([]),
    });
  }

  protected value(key: string): number {
    return this.dashboard()?.summary?.[key] ?? 0;
  }
}
