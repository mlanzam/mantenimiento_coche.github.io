# Mantenimiento de mi coche

App web para móvil (PWA) para llevar el registro del mantenimiento del coche: fecha, kilómetros, tipo de intervención, taller, coste, próximo aviso y notas.

**App publicada:** https://mlanzam.github.io/mantenimiento_coche.github.io/

## Cómo instalarla en el móvil

- **Android (Chrome):** abre el enlace y pulsa *Instalar app* o *Añadir a pantalla de inicio* en el menú ⋮.
- **iPhone (Safari):** abre el enlace, pulsa *Compartir* y luego *Añadir a pantalla de inicio*.

Después funciona sin conexión.

## Datos

Los registros se guardan solo en el navegador del dispositivo (`localStorage`); no se envían a ningún servidor. Se pueden llevar varios coches: pulsa la imagen del coche para cambiarla, añadir otro coche o borrarlo.

Con **Guardar archivo** se descarga una copia en JSON con todos los coches, y con **Cargar archivo** se recupera en otro móvil o navegador (un archivo de la versión anterior, de un solo coche, reemplaza el coche que esté abierto). **Exportar CSV** genera una tabla para Excel que no se puede volver a cargar. Si pasan 14 días con cambios sin copia, la app lo recuerda en el panel de avisos.

## Estructura

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | Estructura de la página |
| `styles.css` | Estilos |
| `app.js` | Lógica: guardar, editar, buscar, exportar e importar |
| `config.js` | Ajustes propios de cada rama: imagen del coche por defecto (Daewoo en `main`, Opel en `pablo`, Fiat en `Raquel`) |
| `manifest.webmanifest` | Nombre, colores e iconos de la app instalada |
| `service-worker.js` | Caché para el uso sin conexión |
| `icon*.png`, `icon.svg`, `apple-touch-icon.png` | Iconos |
| `assets/` | Imágenes del coche (se cambian pulsando la imagen) |

## Publicar cambios

Es una web estática sin dependencias ni compilación: basta con subir los cambios a la rama que GitHub Pages tiene configurada para publicar.

Cada vez que se cambie algún archivo, sube la versión de `CACHE_NAME` en `service-worker.js` (`mi-coche-v8` → `mi-coche-v9`…) para que los móviles donde ya está instalada descarguen la versión nueva.

## Ramas

`main`, `pablo` y `Raquel` tienen el mismo código salvo `config.js`. Al mergear una en otra, git puede traer el `config.js` de la otra rama sin avisar, así que mergea sin confirmar y recupera el de la rama actual:

```
git merge --no-ff --no-commit otra-rama
git checkout HEAD -- config.js
git commit
```
