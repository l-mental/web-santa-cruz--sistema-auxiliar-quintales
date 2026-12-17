# Control de Estibadores

Sistema web independiente para el control de trabajos, asistencia por horario, cuentas de tiendas y clientes externos, consumos personales, adelantos y liquidación semanal.

## Subir a Vercel

El proyecto está configurado para desplegarse directamente como aplicación estática de Vite en Vercel (`vercel.json` incluido, sin variables de entorno obligatorias).

### Opción 1: Desde GitHub + Vercel
1. Sube este repositorio a GitHub.
2. Ingresa a [vercel.com](https://vercel.com) y selecciona **Add New Project**.
3. Importa el repositorio; Vercel detectará automáticamente **Vite**, el comando `npm run build` y la carpeta `dist`.
4. Haz clic en **Deploy**.

### Opción 2: Con Vercel CLI
```bash
npm install -g vercel
vercel --prod
```

## Nota sobre almacenamiento
Los datos se guardan en el navegador (`localStorage`). Usa los botones **Exportar respaldo** e **Importar respaldo** en el panel principal si necesitas trasladar la información entre dispositivos o navegadores.
