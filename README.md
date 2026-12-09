# COMAL · Plataforma e-commerce de hamburguesas

Sitio web para pedir hamburguesas en línea: menú, carrito, cupones, pago, seguimiento del pedido en vivo,
tablero de cocina y reparto, y panel de administración. Hecho con HTML, CSS y JavaScript, sin frameworks.

- **Sitio publicado:** https://comal-smash-12685.netlify.app
- **Documento de requerimientos:** [`Requerimientos-COMAL.docx`](Requerimientos-COMAL.docx)

## Equipo

**Instituto Politécnico Nacional · UPIICSA**
Ingeniería de Requerimientos · Grupo 3NV30 · Equipo 5
Docente: Ma. Eugenia Mares Romero

| Integrante |
|---|
| Flores Percastegui Ricardo Rodrigo |
| Gutiérrez Nava Alejandro |
| Núñez Rangel Antoni |
| Quintero Pavon Luis Aaron |

## Cómo ejecutar el sitio

### Opción 1: en línea (recomendada)

Abre https://comal-smash-12685.netlify.app desde cualquier computadora o celular.
Todos los dispositivos comparten la misma base de datos, así que un pedido hecho en un celular
aparece en segundos en el panel de la sucursal y en el del administrador.

### Opción 2: en tu computadora con Node.js

Requisito: [Node.js](https://nodejs.org) 18 o superior.

```bash
git clone https://github.com/LQuinteroP/comal.git
cd comal
npm start
```

Luego abre http://localhost:5500 en el navegador. Para usar otro puerto: `PORT=8080 npm start`
(en PowerShell: `$env:PORT=8080; npm start`).

### Opción 3: sin instalar nada

Descarga el repositorio (botón **Code → Download ZIP**), descomprímelo y abre `index.html` con doble clic.

> En las opciones 2 y 3 no hay servidor de base de datos, así que la información se guarda solo en el
> navegador (`localStorage`) y no se comparte con otros dispositivos. Para ver el seguimiento en vivo,
> abre `pedido.html` y `sucursal.html` en dos pestañas del mismo navegador.

## Cuentas de prueba

Contraseña de todas: `comal123`. También aparecen en la ventana de inicio de sesión del sitio.

| Rol | Correo |
|---|---|
| Cliente | cliente@comal.example |
| Personal de sucursal | sucursal@comal.example |
| Repartidor | reparto@comal.example |
| Administrador | admin@comal.example |

- **Tarjetas de prueba:** `4242 4242 4242 4242` (aprobada) y `4000 0000 0000 0002` (rechazada). El pago es simulado: no se hacen cobros reales.
- **Cupones:** `BIENVENIDA`, `COMAL20`, `ENVIOGRATIS`. `VERANO25` está vencido a propósito.
- Es una base de demostración: no uses contraseñas ni tarjetas reales.

## Páginas

| Página | Qué hace |
|---|---|
| `index.html` | Menú por categorías, búsqueda, filtros, personalización, carrito y sucursales |
| `checkout.html` | Realizar pedido en 5 pasos |
| `pedido.html` | Seguimiento en vivo, cancelación y calificación |
| `cuenta.html` | Historial, correos de confirmación y perfil |
| `sucursal.html` | Tablero de cocina y panel de reparto |
| `admin.html` | Reportes, pedidos, menú y precios, cupones y sucursales |
| `marca.html` | Manual de marca |
| `requerimientos.html` | Trazabilidad de requerimientos (RF y RNF) |
| `privacidad.html` | Aviso de privacidad |

## Estructura

```
assets/              estilos, imágenes y JavaScript del sitio
netlify/functions/   función db.mjs: base de datos compartida (Netlify Blobs) en /api/db
pruebas/             batería automatizada de 86 pruebas y sus resultados
servidor.mjs         servidor local para la opción 2
```

## Pruebas

Los resultados de la última ejecución están en [`pruebas/resultados.txt`](pruebas/resultados.txt): 86 pruebas, 86 pasaron.
La batería abre varios navegadores a la vez con Google Chrome, así que necesita Chrome instalado y `puppeteer-core`:

```bash
npm install puppeteer-core
node pruebas/suite.mjs <URL de una publicación de prueba en Netlify>
```

Úsala contra una publicación de prueba (*deploy preview*), no contra el sitio publicado: crea y borra datos.

## Publicar en Netlify

```bash
npx netlify-cli deploy --prod --no-build --dir <carpeta con los .html y assets> --functions netlify/functions
```

Para `--dir` usa una copia que tenga solo los `.html` y la carpeta `assets`, para no publicar `node_modules` ni las pruebas.

Sin `--prod` se crea una publicación de prueba con su propia base de datos, separada de la del sitio publicado.
