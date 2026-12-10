# Pruebas de RemateCR AI

Esta carpeta guarda el plan, matriz de cobertura y reportes de ejecución del backend.

- [Informe de ejecución — 10 de diciembre de 2026](informe-2026-12-10.md)

## Ejecutar

Desde `backend/`:

```powershell
npm test
```

El comando usa `node --test`, la base PostgreSQL embebida y respuestas simuladas para proveedores externos; no requiere llamar a Hacienda ni a proveedores de IA reales.
