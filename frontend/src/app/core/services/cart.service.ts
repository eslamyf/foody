import { Injectable, signal, computed } from '@angular/core';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  image?: string;
  restaurantId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  // Signal managing cart items list
  private cartItems = signal<CartItem[]>([]);

  // Computed signals for dynamic calculation
  public items = computed(() => this.cartItems());
  public totalItemsCount = computed(() => this.cartItems().reduce((acc, item) => acc + item.qty, 0));
  public subTotal = computed(() => this.cartItems().reduce((acc, item) => acc + (item.price * item.qty), 0));
  
  // Dynamic business rules configuration
  public tax = computed(() => this.subTotal() * 0.05);
  public deliveryFee = signal(30); // Flat 30 EGP fee as approved in structural rules
  public discount = signal(0);     // Computed or direct coupon discounts

  public discountPercent = signal(0);
  public totalVal = computed(() => Math.max(0, this.subTotal() + this.tax() + this.deliveryFee() - this.subTotal() * this.discountPercent()));

  constructor() {
    // Load existing cart items from LocalStorage
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart); if (Array.isArray(parsed)) this.cartItems.set(parsed.filter((i:any)=>i && typeof i.id==='string' && typeof i.name==='string' && Number.isFinite(i.price) && Number.isFinite(i.qty) && i.qty>0));
      } catch (e) {
        localStorage.removeItem('cart');
      }
    }
  }

  private saveCart(items: CartItem[]) {
    this.cartItems.set(items);
    localStorage.setItem('cart', JSON.stringify(items));
  }

  addToCart(item: Omit<CartItem, 'qty'>, qty: number = 1): void {
    const existingRestaurant = this.cartItems()[0]?.restaurantId;
    if (item.restaurantId && existingRestaurant && existingRestaurant !== item.restaurantId) this.clearCart();
    const current = [...this.cartItems()];
    const existing = current.find(i => i.id === item.id);
    if (existing) {
      existing.qty += qty;
    } else {
      current.push({ ...item, qty });
    }
    this.saveCart(current);
  }

  removeItem(id: string): void {
    const filtered = this.cartItems().filter(item => item.id !== id);
    this.saveCart(filtered);
  }

  updateQuantity(id: string, action: 'plus' | 'minus'): void {
    const current = this.cartItems().map(item => {
      if (item.id === id) {
        let newQty = item.qty;
        if (action === 'plus') {
          newQty++;
        } else if (action === 'minus' && item.qty > 1) {
          newQty--;
        }
        return { ...item, qty: newQty };
      }
      return item;
    });
    this.saveCart(current);
  }

  applyPromoCode(code: string): boolean {
    const upperCode = code.trim().toUpperCase();
    if (upperCode === 'SAVE10') {
      this.discountPercent.set(0.10); this.discount.set(this.subTotal()*0.10);
      return true;
    } else if (upperCode === 'FOODY20') {
      this.discountPercent.set(0.20); this.discount.set(this.subTotal()*0.20);
      return true;
    } else {
      this.discountPercent.set(0); this.discount.set(0);
      return false;
    }
  }

  clearCart(): void {
    this.saveCart([]);
    this.discountPercent.set(0); this.discount.set(0);
  }
}
