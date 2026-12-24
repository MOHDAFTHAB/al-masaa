import { Injectable, inject, isDevMode } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Employee {
  id?: number;
  name: string;
  role: string;
  salary: string;
  paidSalary: string;
  pending: string;
  overTime: string;
}

export const FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'role', label: 'Role' },
  { key: 'salary', label: 'Salary' },
  { key: 'paidSalary', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'overTime', label: 'Overtime' },
] as const;
const MONEY: string[] = ['salary', 'paidSalary', 'pending'];

export function show(e: Employee, key: (typeof FIELDS)[number]['key']): string {
  const value = e[key] ?? '';
  if (!MONEY.includes(key) || !value.trim()) return value;

  const amount = Number(value.replace(/,/g, ''));
  if (Number.isNaN(amount)) return value;

  return 'AED ' + amount.toLocaleString('en-AE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  // Local run goes through the proxy; a production build calls Railway directly.
  private url = isDevMode()
    ? '/api/employees'
    : 'https://disciplined-enjoyment-production-561e652f.up.railway.app/api/employees';

  list() { return this.http.get<Employee[]>(this.url); }
  add(e: Employee) { return this.http.post<Employee>(this.url, e); }
  update(e: Employee) { return this.http.put<Employee>(`${this.url}/${e.id}`, e); }
}
