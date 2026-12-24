import { Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { CanActivateFn, Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { LoginComponent } from './app/login.component';
import { HomeComponent } from './app/home.component';

const loggedIn: CanActivateFn = () =>
  sessionStorage.getItem('user') ? true : inject(Router).createUrlTree(['/login']);

const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'home', component: HomeComponent, canActivate: [loggedIn] },
  { path: '**', redirectTo: 'login' },
];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
class AppComponent {}

bootstrapApplication(AppComponent, {
  providers: [provideRouter(routes), provideHttpClient()],
}).catch(console.error);
