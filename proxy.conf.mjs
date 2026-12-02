// Dev server proxy (ng serve): forwards /api to bakery-golang, so the browser
// sees one origin, like with nginx in Docker. The path is kept unchanged.
// Default target is the backend on the host; the Dockerfile's dev stage sets
// API_PROXY_TARGET=http://backend:8080 for the compose network.
export default {
  '/api': {
    target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080',
    changeOrigin: true,
    secure: false,
  },
};
