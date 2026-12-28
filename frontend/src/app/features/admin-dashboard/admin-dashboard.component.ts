import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

interface UserAccount { _id: string; name: string; email: string; role: string; status: 'active' | 'suspended'; }
interface AdminStats { totalUsers: number; activeShops: number; totalVolume: number; platformProfit: number; }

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
  users: UserAccount[] = [];
  stats: AdminStats | null = null;
  loading = true;
  error = '';

  constructor(private authService: AuthService, private router: Router, private http: HttpClient) {}

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    this.http.get<any>(`${environment.apiUrl}/admin/stats`).subscribe({
      next: r => { this.stats = r.data; this.loading = false; },
      error: () => { this.error = 'Could not load live stats. Check that the backend is running and you are signed in as admin.'; this.loading = false; }
    });
    this.http.get<any>(`${environment.apiUrl}/admin/users`).subscribe({
      next: r => { this.users = r.data || []; },
      error: () => { this.users = []; }
    });
  }

  setSection(section: string): void { this.activeSection = section; this.isSidebarOpen = false; }
  toggleSidebar(): void { this.isSidebarOpen = !this.isSidebarOpen; }

  toggleUserStatus(user: UserAccount): void {
    const next = user.status === 'active' ? 'suspended' : 'active';
    this.http.patch<any>(`${environment.apiUrl}/admin/users/${user._id}/status`, { status: next }).subscribe({
      next: r => { user.status = r.data.status; },
      error: () => { this.error = 'Could not update this user.'; }
    });
  }

  logout(): void { this.authService.logout(); this.router.navigate(['/auth/login']); }
}
