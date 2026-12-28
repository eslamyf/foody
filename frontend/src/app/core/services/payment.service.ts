import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private apiUrl = `${environment.apiUrl}/payments`;

  constructor(private http: HttpClient) {}

  processPayment(paymentData: {
    orderId?: string;
    bookingId?: string;
    amount: number;
    paymentMethod: 'cash' | 'card' | 'wallet' | 'stripe';
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/process`, paymentData);
  }

  refundPayment(paymentId: string, amount?: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/refund`, { paymentId, amount });
  }
}
