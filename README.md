# COMAL · Plataforma e-commerce de hamburguesas

Proyecto de Ingeniería de Requerimientos (3NV30, UPIICSA IPN). HTML, CSS y JavaScript sin frameworks.

- **Sitio publicado:** https://comal-smash-12685.netlify.app
- **Repositorio:** https://github.com/LQuinteroP/comal
- **Documento de requerimientos:** [`Requerimientos-COMAL.docx`](Requerimientos-COMAL.docx)

## Cómo abrirlo

- Doble clic en `index.html`, o bien
- `node servidor.mjs` y abrir http://localhost:5500

## Cuentas de prueba (contraseña `comal123`)

| Rol | Correo |
|---|---|
| Cliente | cliente@comal.example |
| Personal de sucursal | sucursal@comal.example |
| Repartidor | reparto@comal.example |
| Administrador | admin@comal.example |

Tarjetas de prueba: `4242 4242 4242 4242` (aprobada), `4000 0000 0000 0002` (rechazada).
Cupones: `BIENVENIDA`, `COMAL20`, `ENVIOGRATIS`; `VERANO25` está vencido.

## Páginas

| Página | Qué hace |
|---|---|
| `index.html` | Menú por categorías, búsqueda, filtros, personalización, carrito, cupones, sucursales |
| `checkout.html` | Realizar pedido en 5 pasos |
| `pedido.html` | Seguimiento en vivo, cancelación, calificación |
| `cuenta.html` | Historial, correos de confirmación, perfil y derechos ARCO |
| `sucursal.html` | Tablero de cocina y panel de reparto |
| `admin.html` | Reportes, pedidos, menú y precios, cupones, sucursales |
| `marca.html` | Manual de marca |
| `requerimientos.html` | Trazabilidad RF/RNF |
| `privacidad.html` | Aviso de privacidad |

Para ver el seguimiento en vivo, abre `pedido.html` en un dispositivo y `sucursal.html` en otro (o en otra pestaña).

## Datos

- **En Netlify** (https://comal-smash-12685.netlify.app) todos los dispositivos comparten la misma base:
  la función `netlify/functions/db.mjs` (ruta `/api/db`) guarda usuarios, productos, sucursales, cupones,
  pedidos y correos en Netlify Blobs. Cada cambio se envía por elemento y se fusiona con escritura
  condicional, y cada página revisa novedades cada 2.5 s. «Restablecer demo» borra los datos de todos.
- **En local** (doble clic o `node servidor.mjs`) no hay función, así que los datos viven solo en el
  `localStorage` de ese navegador.
- La sesión, el carrito y el pedido en curso siempre se quedan en cada navegador.
- Es una base de demostración que cualquiera con el enlace puede leer: no usen contraseñas reales.

## Publicar

```
npx netlify-cli deploy --prod --no-build --dir <carpeta con los .html y assets> --functions netlify/functions
```
