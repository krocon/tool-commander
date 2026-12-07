import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tools' },
  {
    path: 'tools',
    title: 'Tools | Tool Commander',
    loadComponent: () => import('./features/tools/tools.page').then((m) => m.ToolsPage),
  },
  {
    path: 'projects',
    title: 'Projekte | Tool Commander',
    loadComponent: () => import('./features/projects/projects.page').then((m) => m.ProjectsPage),
  },
  {
    path: 'activity',
    title: 'Aktivitäten | Tool Commander',
    loadComponent: () => import('./features/activity/activity.page').then((m) => m.ActivityPage),
  },
  {
    path: 'settings',
    title: 'Einstellungen | Tool Commander',
    loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: 'tools' },
];
