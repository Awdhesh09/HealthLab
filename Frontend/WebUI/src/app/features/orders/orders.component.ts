import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { LabOrder } from '../../core/models';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './orders.component.html',
  styleUrl: './orders.component.css',
})
export class OrdersComponent {
  private readonly api = inject(ApiService);
  protected readonly orders = signal<LabOrder[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.api.getOrders().subscribe({
      next: value => { this.orders.set(value); this.loading.set(false); },
      error: () => { this.error.set('Unable to load lab orders.'); this.loading.set(false); },
    });
  }
}
