import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { BookingService } from '../../core/services/booking.service';
import { RestaurantService } from '../../core/services/restaurant.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';
import { ScrollAnimateDirective } from '../../shared/directives/scroll-animate.directive';

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    NavbarComponent,
    FooterComponent,
    ScrollAnimateDirective
  ],
  templateUrl: './booking.component.html',
  styleUrls: ['./booking.component.css']
})
export class BookingComponent implements OnInit {
  private fb = inject(FormBuilder);
  private bookingService = inject(BookingService);
  private restaurantService = inject(RestaurantService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  bookingForm!: FormGroup;
  restaurantId: string = '';
  restaurantName: string = 'the Restaurant';
  isLoading = false;
  successMessage: string = '';
  errorMessage: string = '';
  availableSlots: string[] = ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'];

  ngOnInit(): void {
    // 1. Get restaurant ID from URL path parameters
    this.restaurantId = this.route.snapshot.paramMap.get('restaurantId') || '';
    if (!this.restaurantId) {
      this.errorMessage = 'No restaurant selected for booking.';
      return;
    }

    // 2. Fetch restaurant profile to display name
    this.loadRestaurantDetails();

    // 3. Initialize the reactive form
    this.bookingForm = this.fb.group({
      bookingDate: ['', [Validators.required]],
      bookingTime: ['', [Validators.required]],
      numberOfGuests: [2, [Validators.required, Validators.min(1), Validators.max(20)]],
      notes: ['']
    });
  }

  loadRestaurantDetails(): void {
    this.restaurantService.getRestaurants().subscribe({
      next: (res) => {
        if (res.success && res.restaurants) {
          const restaurantObj = res.restaurants.find((r: any) => r._id === this.restaurantId);
          if (restaurantObj) {
            this.restaurantName = restaurantObj.name;
          }
        }
      }
    });
  }

  onSubmit(): void {
    if (this.bookingForm.invalid) {
      this.bookingForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.successMessage = '';
    this.errorMessage = '';

    const payload = {
      restaurantId: this.restaurantId,
      ...this.bookingForm.value
    };

    this.bookingService.createBooking(payload).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success) {
          this.successMessage = 'Table booked successfully! Redirecting to your dashboard...';
          this.bookingForm.reset({ numberOfGuests: 2 });
          setTimeout(() => {
            this.router.navigate(['/dashboard/customer']);
          }, 2000);
        } else {
          this.errorMessage = res.message || 'Failed to book table. Slot may be full.';
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'An error occurred. Please check availability and try again.';
      }
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.bookingForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }
}
