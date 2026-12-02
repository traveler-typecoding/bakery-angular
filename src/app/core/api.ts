// Base path of the Go backend. Relative, so the browser calls the same origin:
// nginx (Docker) or the ng serve proxy (local dev) forwards it to bakery-golang.
export const API_BASE = '/api/v1';
