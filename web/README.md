# Web app

React + TypeScript + Vite + Tailwind CSS frontend for the Fake Review Detector. See the [main README](../README.md).

```bash
npm install
npm run dev      # http://localhost:5173, sends /api requests to http://127.0.0.1:8000
npm run build    # type-check and build into dist/ (served by the API in production)
npm run lint
```

Set `VITE_API_URL` at build time if the API runs on a different domain.
