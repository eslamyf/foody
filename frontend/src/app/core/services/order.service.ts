import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private apiUrl = `${environment.apiUrl}/orders`;

  constructor(private http: HttpClient) {}

  createOrder(orderData: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, orderData);
  }

  getCheckoutPrice(restaurantId: string, items: any[], couponCode?: string, deliveryAddress?: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/checkout-price`, { restaurantId, items, couponCode, deliveryAddress });
  }

  getCustomerOrders(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/customer`);
  }

  getRestaurantOrders(restaurantId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/restaurant/${restaurantId}`);
  }

  updateOrderStatus(id: string, status: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}/status`, { status });
  }

  assignDriver(id: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}/assign`, {});
  }
}
