export type Priority = "low" | "medium" | "high" | "urgent";

export interface PlanItem {
  id: string;
  title: string;
  notes?: string | null;
  scheduled_date: string;
  start_time: string;
  end_time?: string | null;
  priority: Priority;
  timezone: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlanInput {
  title: string;
  notes?: string;
  scheduled_date: string;
  start_time: string;
  end_time?: string;
  priority: Priority;
  timezone: string;
}

export interface ChatResponse {
  answer: string;
  intent: string;
  date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  items: PlanItem[];
}

export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
const TOKEN_KEY = "ai_planner_access_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function cleanPlanInput(input: Partial<PlanInput>) {
  const payload = { ...input };
  if (!payload.end_time) {
    delete payload.end_time;
  }
  return payload;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(getStoredToken() ? { Authorization: `Bearer ${getStoredToken()}` } : {}),
      ...options?.headers
    }
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function createPlan(input: PlanInput): Promise<PlanItem> {
  return request<PlanItem>("/api/plans", {
    method: "POST",
    body: JSON.stringify(cleanPlanInput(input))
  });
}

export async function listPlans(date: string): Promise<PlanItem[]> {
  return request<PlanItem[]>(`/api/plans?date=${encodeURIComponent(date)}`);
}

export async function updatePlan(id: string, input: Partial<PlanInput> & { completed?: boolean }): Promise<PlanItem> {
  return request<PlanItem>(`/api/plans/${id}`, {
    method: "PATCH",
    body: JSON.stringify(cleanPlanInput(input))
  });
}

export async function deletePlan(id: string): Promise<void> {
  await request<void>(`/api/plans/${id}`, { method: "DELETE" });
}

export async function askPlanner(message: string): Promise<ChatResponse> {
  return request<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify({
      message,
      today: new Date().toISOString().slice(0, 10),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    })
  });
}

export async function signup(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export async function getCurrentUser(): Promise<User> {
  return request<User>("/api/auth/me");
}
