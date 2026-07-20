import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { RestaurantService } from '../../core/services/restaurant.service';
import { OrderService } from '../../core/services/order.service';
import { BookingService } from '../../core/services/booking.service';
import { SocketService } from '../../core/services/socket.service';

@Component({
  selector: 'app-vendor-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './vendor-dashboard.component.html',
  styleUrls: []
})
export class VendorDashboardComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private restaurantService = inject(RestaurantService);
  private orderService = inject(OrderService);
  private bookingService = inject(BookingService);
  private socketService = inject(SocketService);
  private router = inject(Router);

  currentUser: any = null;
  restaurant: any = null;
  restaurantId: string = '';
  activeSection = 'overview';
  isSidebarOpen = false;

  orders: any[] = [];
  bookings: any[] = [];

  // Metrics
  todayRevenue = 0;
  ordersCount = 0;
  bookingsCount = 0;

  private socketSub1!: Subscription;
  private socketSub2!: Subscription;

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.router.navigate(['/auth/login']);
      return;
    }

    this.loadRestaurantAndData();
  }

  loadRestaurantAndData(): void {
    // 1. Fetch restaurants owned by this vendor
    this.restaurantService.getRestaurants().subscribe({
      next: (res) => {
        if (res.success && res.restaurants) {
          // Match owner
          this.restaurant = res.restaurants.find(
            (r: any) => r.ownerId === this.currentUser.id || r.ownerId?._id === this.currentUser.id
          );

          if (this.restaurant) {
            this.restaurantId = this.restaurant._id;
            this.loadDashboardData();
            this.initSocketConnection();
          } else {
            console.warn('No restaurant found matching this owner ID.');
          }
        }
      },
      error: (err) => console.error('Failed to load restaurant profile:', err)
    });
  }

  loadDashboardData(): void {
    if (!this.restaurantId) return;

    // Fetch Live Orders
    this.orderService.getRestaurantOrders(this.restaurantId).subscribe({
      next: (res) => {
        if (res.success) {
          this.orders = res.orders;
          this.calculateMetrics();
        }
      }
    });

    // Fetch Table Bookings
    this.bookingService.getRestaurantBookings(this.restaurantId).subscribe({
      next: (res) => {
        if (res.success) {
          this.bookings = res.bookings;
          this.bookingsCount = this.bookings.filter(b => b.status !== 'cancelled').length;
        }
      }
    });
  }

  calculateMetrics(): void {
    this.ordersCount = this.orders.length;
    // Sum revenue for accepted or paid orders
    this.todayRevenue = this.orders
      .filter(o => o.paymentStatus === 'paid' && o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
  }

  initSocketConnection(): void {
    this.socketService.connect();
    this.socketService.joinRestaurantRoom(this.restaurantId);

    // Listen to real-time order placements
    this.socketSub1 = this.socketService.onEvent<any>('newOrderAlert').subscribe({
      next: (data) => {
        console.log('Real-Time Socket: New order received!', data);
        this.playNotificationSound();
        this.loadDashboardData();
      }
    });

    // Listen to real-time table booking requests
    this.socketSub2 = this.socketService.onEvent<any>('newBookingAlert').subscribe({
      next: (data) => {
        console.log('Real-Time Socket: New table booking alert!', data);
        this.playNotificationSound();
        this.loadDashboardData();
      }
    });
  }

  updateOrderStatus(orderId: string, status: string): void {
    this.orderService.updateOrderStatus(orderId, status).subscribe({
      next: (res) => {
        if (res.success) {
          console.log(`Order status updated to: ${status}`);
          this.loadDashboardData();
        }
      },
      error: (err) => console.error('Failed to update order status:', err)
    });
  }

  updateBookingStatus(bookingId: string, status: string): void {
    this.bookingService.updateBookingStatus(bookingId, status).subscribe({
      next: (res) => {
        if (res.success) {
          console.log(`Booking status updated to: ${status}`);
          this.loadDashboardData();
        }
      },
      error: (err) => console.error('Failed to update booking status:', err)
    });
  }

  playNotificationSound(): void {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Tone 1
      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5 note
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      gain1.gain.setValueAtTime(0.3, audioCtx.currentTime);
      osc1.start(audioCtx.currentTime);
      osc1.stop(audioCtx.currentTime + 0.12);

      // Tone 2 (harmony bell chime)
      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880.00, audioCtx.currentTime); // A5 note
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        gain2.gain.setValueAtTime(0.2, audioCtx.currentTime);
        osc2.start(audioCtx.currentTime);
        osc2.stop(audioCtx.currentTime + 0.22);
      }, 120);
    } catch (e) {
      console.warn('Dynamic audio chime blocked by browser autoplay rules:', e);
    }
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
