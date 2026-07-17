# Portal de Gestión de Eventos

Prototipo navegable de una plataforma centralizada para gestionar el ciclo de vida completo de los eventos: procesos, roles, actividades, riesgos, aprobaciones y gobernanza.

Publicado como sitio estático en GitHub Pages (HTML + CSS + JavaScript, sin backend). Los datos se guardan en `localStorage` del navegador de cada usuario.

## Estructura

```
portal-gestion-eventos/
├── index.html          Pantallas del portal
├── .nojekyll           Evita el procesamiento Jekyll en GitHub Pages
├── css/styles.css      Diseño visual
├── js/data.js          Catálogos y datos de demostración
└── js/app.js           Lógica: render, permisos, reglas de flujo
```

## Qué demuestra

- Inicio de sesión simulado con 6 roles y permisos diferenciados.
- Dashboard con indicadores, alertas, hitos y carga de trabajo.
- Creación y consulta de eventos.
- Flujo de 9 etapas con condición de salida y handoff controlado.
- Plan de actividades con responsable, aprobador, reemplazo, dependencias y estados.
- Riesgos e incidencias con criticidad calculada (probabilidad × impacto).
- Aprobaciones simuladas con bitácora de decisiones automática.
- Reglas de gobernanza e indicadores.
- Cierre formal con lista de verificación y lecciones aprendidas.

## Ejecutar localmente

Abre `index.html` en el navegador, o usa la extensión Live Server de Visual Studio Code.

## Publicar en GitHub Pages

1. Crea un repositorio público llamado `portal-gestion-eventos`.
2. Sube todos los archivos manteniendo las carpetas `css/` y `js/`.
3. Ve a **Settings → Pages → Build and deployment**.
4. En **Source** elige `Deploy from a branch`, rama `main`, carpeta `/ (root)` y guarda.
5. El sitio queda en `https://TU-USUARIO.github.io/portal-gestion-eventos/`.

## Limitación conocida

Los datos viven en el navegador de cada persona: no hay colaboración real entre usuarios. Para una versión multiusuario se debe conectar este frontend a un servicio externo de autenticación y base de datos.
