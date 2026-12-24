import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main>
      <section class="plan">
        <svg viewBox="0 0 400 320" aria-hidden="true">
          <g fill="none" stroke="#dce8f0">
            <path stroke-width="6" d="M40 40H360V280H230M180 280H40V40"/>
            <path stroke-width="4" d="M220 40V130M220 175V280M40 170H120M165 170H220"/>
            <path d="M180 280V230A50 50 0 0 1 230 280M220 130A45 45 0 0 1 265 175H220M120 170A45 45 0 0 1 165 215V170"/>
            <path d="M40 20H360M40 14V26M360 14V26M380 40V280M374 40H386M374 280H386"/>
            <rect x="70" y="70" width="90" height="55"/><circle cx="295" cy="100" r="30"/>
          </g>
        </svg>
        <h1>Al Masaa</h1>
        <p>Architecture and interior design</p>
      </section>
      <form (ngSubmit)="login()">
        <h2>Sign in</h2>
        <label>Username <input name="u" [(ngModel)]="username" autocomplete="username" required></label>
        <label>Password <input name="p" type="password" [(ngModel)]="password" autocomplete="current-password" required></label>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button type="submit">Sign in</button>
      </form>
    </main>`,
  styles: `
    main { display:grid; grid-template-columns:3fr 2fr; min-height:100vh; }
    .plan { background:var(--blue); color:#fff; display:flex; flex-direction:column; justify-content:center; padding:8%;
      background-image:linear-gradient(#ffffff12 1px,transparent 1px),linear-gradient(90deg,#ffffff12 1px,transparent 1px);
      background-size:24px 24px; }
    svg { width:100%; max-width:460px; margin-bottom:32px; }
    h1 { font-size:3rem; } p { margin:4px 0 0; }
    form { align-self:center; justify-self:center; width:min(320px,85%); display:grid; gap:16px; }
    @media (max-width:760px) { main { grid-template-columns:1fr; } .plan { padding:32px; } svg { display:none; } form { padding:40px 0; } }
  `,
})
export class LoginComponent {
  private router = inject(Router);
  username = '';
  password = '';
  error = signal('');

  // Demo login only. Replace with a real backend login before real use.
  login() {
    if (this.username === 'admin' && this.password === 'almasaa123') {
      sessionStorage.setItem('user', this.username);
      this.router.navigate(['/home']);
    } else {
      this.error.set('Wrong username or password.');
    }
  }
}
