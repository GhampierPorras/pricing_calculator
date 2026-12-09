# Proyecto Calculadora pricing Demo Web

## Arquitectura y stack
- Frontend estático sin bundler (HTML5, CSS3, JavaScript ES Modules nativo).
- No introduzcas frameworks (React, Vue) ni dependencias externas sin pedirlo antes.
- Los datos se almacenan en archivos JSON dentro de `/data/`.

## Estructura de datos (JSON)
- Valida o maneja con seguridad si un campo opcional viene vacío o ausente al renderizar.

## Convenciones de código
- Separa la carga/filtrado de datos de la manipulación del DOM.

## Cómo probar en local
- Sirve la carpeta con un servidor local (con python -m http.server 8080) para evitar errores de `CORS` al hacer `fetch` de archivos JSON.

## Reglas de UI / UX y CSS
- Mantén CSS puro (sin Tailwind, Bootstrap ni librerías externas).
- Usa variables CSS (`:root`) para colores, espaciados y tipografía.
- No cambies los `id`, `data-*` ni clases que estén referenciados en `/js/*.js`.
- Asegura contraste legible (WCAG AA), estados `:hover` / `:focus-visible` y estados vacíos o de carga cuando no haya datos del JSON.
