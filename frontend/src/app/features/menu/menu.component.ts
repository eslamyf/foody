import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { RestaurantService } from '../../core/services/restaurant.service';
import { CartService } from '../../core/services/cart.service';

import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';
import { ScrollAnimateDirective } from '../../shared/directives/scroll-animate.directive';

interface FoodItem {
  id?: string;
  name: string;
  category: string;
  price: number;
  image: string;
  weightOrSize: string;
  quantity: number;
}

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [
    CommonModule, 
    RouterModule, 
    NavbarComponent, 
    FooterComponent, 
    ScrollAnimateDirective
  ],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.css']
})
export class MenuComponent implements OnInit {
  @Input() isEmbedded = false;

  categories: string[] = ['Burgers', 'Pizza', 'Sushi', 'Snacks', 'Salads', 'Drinks', 'Desserts'];
  selectedCategory: string = 'Burgers';
  menuItems: FoodItem[] = [];
  restaurantId = '';
  isDemoMenu = false;
  loadError = '';
  filteredItems: FoodItem[] = [];

  // Default fallback static items if backend database is not populated yet
  private defaultItems: FoodItem[] = [
    { name: 'Royal De Luxe', category: 'Burgers', price: 2.50, image: 'assets/images/burger.png', weightOrSize: '140 g', quantity: 1 },
    { name: 'Chicken Roll', category: 'Burgers', price: 4.50, image: 'assets/images/chicken-roll.png', weightOrSize: '290 g', quantity: 1 },
    { name: 'Double Fish', category: 'Sushi', price: 3.00, image: 'assets/images/spring-roll.png', weightOrSize: '160 g', quantity: 1 },
    { name: 'Sub "Meat"', category: 'Snacks', price: 3.50, image: 'assets/images/sandwich.png', weightOrSize: '190 g', quantity: 1 },
    { name: 'Salad "Caesar"', category: 'Salads', price: 4.50, image: 'assets/images/sandwich.png', weightOrSize: '150 g', quantity: 1 },
    { name: 'Chicken Premier', category: 'Burgers', price: 2.30, image: 'assets/images/burger.png', weightOrSize: '140 g', quantity: 1 },
    { name: 'Pizza "Italian"', category: 'Pizza', price: 7.50, image: 'assets/images/pizza.png', weightOrSize: '30 cm', quantity: 1 },
    { name: 'Chicken Wings (7)', category: 'Snacks', price: 3.50, image: 'assets/images/fried-chicken.png', weightOrSize: '350 g', quantity: 1 }
  ];

  constructor(
    private restaurantService: RestaurantService,
    private cartService: CartService
  ) {}

  ngOnInit(): void {
    this.loadMenu();
  }

  loadMenu(): void {
    // Try to load items from DB
    this.restaurantService.getRestaurants().subscribe({
      next: (res) => {
        if (res.success && res.restaurants && res.restaurants.length > 0) {
          const restaurantId = res.restaurants[0]._id; this.restaurantId = restaurantId;
          this.restaurantService.getRestaurantMenu(restaurantId).subscribe({
            next: (menuRes) => {
              if (menuRes.success && menuRes.menuItems && menuRes.menuItems.length > 0) {
                this.menuItems = menuRes.menuItems.map((item: any) => ({
                  id: item._id,
                  name: item.name,
                  category: item.category || 'Snacks',
                  price: item.price,
                  image: item.image ? (String(item.image).startsWith('http') ? item.image : `assets/images/${item.image}`) : 'assets/images/burger.png',
                  weightOrSize: item.sizes && item.sizes.length > 0 ? item.sizes[0].name : 'Standard',
                  quantity: 1
                }));
                this.filterMenu();
                return;
              }
              this.useFallbackItems();
            },
            error: () => this.useFallbackItems()
          });
        } else {
          this.useFallbackItems();
        }
      },
      error: () => this.useFallbackItems()
    });
  }

  private useFallbackItems(): void {
    this.isDemoMenu = true; this.loadError = 'Live menu unavailable — showing demo items that cannot be ordered.';
    this.menuItems = [...this.defaultItems];
    this.filterMenu();
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.filterMenu();
  }

  filterMenu(): void {
    this.filteredItems = this.menuItems.filter(
      item => (item.category || '').toLowerCase() === this.selectedCategory.toLowerCase()
    );
  }

  incrementQuantity(item: FoodItem): void {
    item.quantity++;
  }

  decrementQuantity(item: FoodItem): void {
    if (item.quantity > 1) {
      item.quantity--;
    }
  }

  addToCart(item: FoodItem): void {
    if (!item.id || !this.restaurantId) { this.loadError = 'This demo item cannot be ordered. Please try again when the live menu is available.'; return; }
    this.cartService.addToCart({
      restaurantId: this.restaurantId,
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image
    }, item.quantity);
    
    // Success UX notification (replaces blocky browser alerts)
    console.log(`Success: Added ${item.quantity} x ${item.name} to reactive cart.`);
    item.quantity = 1; // Reset selection quantity
  }
}
