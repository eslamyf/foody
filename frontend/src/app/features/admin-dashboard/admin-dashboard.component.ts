import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

interface UserAccount {
  name: string;
  email: string;
  role: string;
  status: 'active' | 'suspended';
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: []
})
export class AdminDashboardComponent implements OnInit {
  currentUser: any = null;
  activeSection = 'overview';
  isSidebarOpen = false;

  mockUsers: UserAccount[] = [
    { name: 'Ahmed Mohamed', email: 'ahmed@example.com', role: 'customer', status: 'active' },
    { name: 'Burger Palace', email: 'manager@burgerpalace.com', role: 'restaurant', status: 'active' },
    { name: 'Omar Hassan', email: 'omar@driver.com', role: 'delivery', status: 'active' },
    { name: 'Eslam Yasser', email: 'eslam@admin.com', role: 'admin', status: 'active' }
  ];

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
  }

  setSection(section: string): void {
    this.activeSection = section;
    this.isSidebarOpen = false;
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  toggleUserStatus(user: UserAccount): void {
    user.status = user.status === 'active' ? 'suspended' : 'active';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}
