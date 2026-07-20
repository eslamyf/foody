import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../../core/services/order.service';
import { BookingService } from '../../core/services/booking.service';
import { SocketService } from '../../core/services/socket.service';

import { TranslationService } from '../../core/services/translation.service';

@Component({
  selector: 'app-customer-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './customer-dashboard.component.html',
  styleUrls: []
})
export class CustomerDashboardComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private orderService = inject(OrderService);
  private bookingService = inject(BookingService);
  private socketService = inject(SocketService);
  public lang = inject(TranslationService);
  private router = inject(Router);

  currentUser: any = null;
  userInitials = 'C';
  activeSection = 'overview';
  isSidebarOpen = false;

  orders: any[] = [];
  bookings: any[] = [];

  // Metrics
  pendingOrdersCount = 0;
  totalOrdersSpend = 0;
  confirmedBookingsCount = 0;

  private socketSub1!: Subscription;
  private socketSub2!: Subscription;

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.router.navigate(['/auth/login']);
      return;
    }

    // Extract Initials
    if (this.currentUser.name) {
      const parts = this.currentUser.name.split(' ');
      this.userInitials = parts.map((p: string) => p[0]).join('').toUpperCase().substr(0, 2);
    }

    this.loadDashboardData();
    this.initSocketConnection();
  }

  loadDashboardData(): void {
    // 1. Fetch customer orders
    this.orderService.getCustomerOrders().subscribe({
      next: (res) => {
        if (res.success) {
          this.orders = res.orders;
          this.calculateMetrics();
        }
      },
      error: (err) => console.error('Failed to load customer orders:', err)
    });

    // 2. Fetch customer bookings
    this.bookingService.getCustomerBookings().subscribe({
      next: (res) => {
        if (res.success) {
          this.bookings = res.bookings;
          this.confirmedBookingsCount = this.bookings.filter(b => b.status === 'confirmed').length;
        }
      },
      error: (err) => console.error('Failed to load customer bookings:', err)
    });
  }

  calculateMetrics(): void {
    this.pendingOrdersCount = this.orders.filter(o => o.status === 'pending' || o.status === 'accepted' || o.status === 'preparing').length;
    this.totalOrdersSpend = this.orders
      .filter(o => o.paymentStatus === 'paid' && o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
  }

  initSocketConnection(): void {
    this.socketService.connect();

    // Listen to real-time status modifications of this customer's active orders
    this.socketSub1 = this.socketService.onEvent<any>('orderStatusChanged').subscribe({
      next: (data) => {
        console.log('Real-Time Order Update Received:', data);
        this.loadDashboardData();
      }
    });

    // Listen to real-time status modifications of this customer's table bookings
    this.socketSub2 = this.socketService.onEvent<any>('bookingStatusChanged').subscribe({
      next: (data) => {
        console.log('Real-Time Booking Update Received:', data);
        this.loadDashboardData();
      }
    });
  }

  setSection(section: string): void {
    this.activeSection = section;
    this.isSidebarOpen = false;
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  logout(): void {
    this.authService.logout();
    this.socketService.disconnect();
    this.router.navigate(['/auth/login']);
  }

  ngOnDestroy(): void {
    if (this.socketSub1) this.socketSub1.unsubscribe();
    if (this.socketSub2) this.socketSub2.unsubscribe();
    this.socketService.disconnect();
  }
}
