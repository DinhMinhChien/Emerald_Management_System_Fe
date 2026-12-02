import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { roleGuard } from './core/role.guard';

const placeholder = () =>
  import('./features/manager/section-placeholder').then((m) => m.SectionPlaceholder);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    title: 'Đăng nhập · Emerald',
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'change-password',
    title: 'Đặt mật khẩu mới · Emerald',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/change-password-page').then((m) => m.ChangePasswordPage),
  },
  {
    path: 'manager',
    canActivate: [roleGuard('MANAGER')],
    loadComponent: () => import('./features/manager/manager-shell').then((m) => m.ManagerShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Tổng quan · Emerald',
        loadComponent: () =>
          import('./features/manager/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'apartments',
        title: 'Căn hộ · Emerald',
        loadComponent: () =>
          import('./features/manager/apartments/apartment-list-page').then((m) => m.ApartmentListPage),
      },
      {
        path: 'apartments/:id',
        loadComponent: () =>
          import('./features/manager/apartments/apartment-detail-shell').then((m) => m.ApartmentDetailShell),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          {
            path: 'overview',
            title: 'Căn hộ · Tổng quan · Emerald',
            loadComponent: () =>
              import('./features/manager/apartments/apartment-overview-page').then((m) => m.ApartmentOverviewPage),
          },
          {
            path: 'residents',
            title: 'Căn hộ · Cư trú · Emerald',
            loadComponent: () =>
              import('./features/manager/apartments/apartment-residents-page').then((m) => m.ApartmentResidentsPage),
          },
          {
            path: 'vehicles',
            title: 'Căn hộ · Phương tiện · Emerald',
            loadComponent: () =>
              import('./features/manager/apartments/apartment-vehicles-page').then((m) => m.ApartmentVehiclesPage),
          },
          {
            path: 'invoices',
            title: 'Căn hộ · Hóa đơn · Emerald',
            loadComponent: () =>
              import('./features/manager/apartments/apartment-invoices-page').then((m) => m.ApartmentInvoicesPage),
          },
          {
            path: 'incidents',
            title: 'Căn hộ · Sự cố · Emerald',
            loadComponent: () =>
              import('./features/manager/apartments/apartment-incidents-page').then((m) => m.ApartmentIncidentsPage),
          },
        ],
      },
      {
        path: 'residents',
        title: 'Cư dân · Emerald',
        loadComponent: () =>
          import('./features/manager/residents/resident-list-page').then((m) => m.ResidentListPage),
      },
      {
        path: 'residents/:id',
        title: 'Hồ sơ cư dân · Emerald',
        loadComponent: () =>
          import('./features/manager/residents/resident-profile-page').then((m) => m.ResidentProfilePage),
      },
      {
        path: 'invoices/new',
        title: 'Tạo hóa đơn tháng · Emerald',
        loadComponent: () =>
          import('./features/manager/invoices/billing-create-page').then((m) => m.BillingCreatePage),
      },
      {
        path: 'invoices/:id',
        title: 'Chi tiết hóa đơn · Emerald',
        loadComponent: () =>
          import('./features/manager/invoices/invoice-detail-page').then((m) => m.InvoiceDetailPage),
      },
      {
        path: 'invoices',
        title: 'Hóa đơn · Emerald',
        loadComponent: () =>
          import('./features/manager/invoices/invoice-list-page').then((m) => m.InvoiceListPage),
      },
      {
        path: 'incidents/:id',
        title: 'Chi tiết sự cố · Emerald',
        loadComponent: () =>
          import('./features/manager/incidents/incident-detail-page').then((m) => m.IncidentDetailPage),
      },
      {
        path: 'incidents',
        title: 'Sự cố · Emerald',
        loadComponent: () =>
          import('./features/manager/incidents/incident-list-page').then((m) => m.IncidentListPage),
      },
    ],
  },
  {
    path: 'resident',
    canActivate: [roleGuard('RESIDENT')],
    loadComponent: () => import('./features/resident/resident-shell').then((m) => m.ResidentShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        title: 'Trang chủ · Emerald',
        loadComponent: () =>
          import('./features/resident/home/resident-home-page').then((m) => m.ResidentHomePage),
      },
      {
        path: 'invoices',
        title: 'Hóa đơn · Emerald',
        loadComponent: () =>
          import('./features/resident/invoices/resident-invoices-page').then((m) => m.ResidentInvoicesPage),
      },
      {
        path: 'incidents',
        title: 'Yêu cầu sự cố · Emerald',
        loadComponent: () =>
          import('./features/resident/incidents/resident-incidents-page').then((m) => m.ResidentIncidentsPage),
      },
      {
        path: 'incidents/:id',
        title: 'Chi tiết yêu cầu · Emerald',
        loadComponent: () =>
          import('./features/resident/incidents/resident-incident-detail-page').then(
            (m) => m.ResidentIncidentDetailPage,
          ),
      },
      {
        path: 'profile',
        title: 'Hồ sơ của tôi · Emerald',
        loadComponent: () =>
          import('./features/resident/profile/resident-profile-page').then((m) => m.ResidentProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
