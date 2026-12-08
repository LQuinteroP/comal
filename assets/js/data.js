/* COMAL · datos semilla del catálogo, sucursales, cupones y cuentas demo */
window.C = window.C || {};

C.SEED = {
  categories: [
    { id: 'hamburguesas', name: 'Hamburguesas' },
    { id: 'combos', name: 'Combos' },
    { id: 'papas', name: 'Papas' },
    { id: 'bebidas', name: 'Bebidas' },
    { id: 'postres', name: 'Postres' }
  ],

  ingredients: {
    carne:     { name: 'Carne smash 90 g', layer: 'patty', extra: 35, max: 3, fixed: true },
    carne_veg: { name: 'Medallón de frijol y hongo', layer: 'pattyVeg', extra: 32, max: 2, fixed: true },
    queso:     { name: 'Queso americano', layer: 'cheese', extra: 15, max: 3 },
    oaxaca:    { name: 'Queso Oaxaca gratinado', layer: 'oaxaca', extra: 18, max: 2 },
    tocino:    { name: 'Tocino ahumado', layer: 'bacon', extra: 22, max: 2 },
    lechuga:   { name: 'Lechuga', layer: 'lettuce', extra: 6, max: 1 },
    jitomate:  { name: 'Jitomate', layer: 'tomato', extra: 8, max: 1 },
    cebolla:   { name: 'Cebolla asada', layer: 'onion', extra: 8, max: 2 },
    pepinillo: { name: 'Pepinillos', layer: 'pickles', extra: 8, max: 2 },
    pina:      { name: 'Piña al comal', layer: 'pineapple', extra: 12, max: 1 },
    aguacate:  { name: 'Aguacate', layer: 'avocado', extra: 25, max: 1 },
    jalapeno:  { name: 'Jalapeño', layer: 'jalapeno', extra: 10, max: 2 },
    huevo:     { name: 'Huevo estrellado', layer: 'egg', extra: 15, max: 1 },
    hongos:    { name: 'Hongos al ajillo', layer: 'mushroom', extra: 18, max: 1 },
    salsa:     { name: 'Salsa de la casa', layer: 'sauce', extra: 6, max: 1 },
    chipotle:  { name: 'Mayo de chipotle', layer: 'sauceChipotle', extra: 6, max: 1 },
    verde:     { name: 'Salsa verde con cilantro', layer: 'sauceVerde', extra: 6, max: 1 }
  },

  extrasOrder: ['carne', 'queso', 'tocino', 'aguacate', 'jalapeno', 'huevo', 'cebolla', 'pepinillo', 'oaxaca', 'pina', 'hongos', 'chipotle'],

  drinks: [
    { id: 'jamaica', name: 'Agua de jamaica', extra: 0 },
    { id: 'horchata', name: 'Horchata', extra: 0 },
    { id: 'refresco', name: 'Refresco de vidrio', extra: 0 },
    { id: 'limonada', name: 'Limonada mineral', extra: 6 }
  ],

  products: [
    { id: 'la-comal', cat: 'hamburguesas', name: 'La Comal', price: 149, tag: 'La de la casa', tone: '#F1B31C',
      desc: 'Doble carne aplastada hasta que hace costra, doble queso americano, cebolla asada y pepinillos. La que nos dio nombre.',
      stack: ['salsa', 'cebolla', 'queso', 'carne', 'queso', 'carne', 'pepinillo'] },
    { id: 'chipotle', cat: 'hamburguesas', name: 'Chipotle Ahumada', price: 165, tag: 'Picante', tone: '#E4583A',
      desc: 'Carne smash, queso Oaxaca gratinado, tocino ahumado, lechuga y mayo de chipotle.',
      stack: ['chipotle', 'tocino', 'oaxaca', 'carne', 'lechuga'] },
    { id: 'pastor', cat: 'hamburguesas', name: 'Pastor Smash', price: 159, tag: 'Nueva', tone: '#F08A3E',
      desc: 'Carne marinada al pastor, piña asada en el comal, cebolla, queso y salsa verde con cilantro.',
      stack: ['verde', 'pina', 'cebolla', 'queso', 'carne'] },
    { id: 'triple', cat: 'hamburguesas', name: 'Triple Fierro', price: 199, tone: '#C9A27A',
      desc: 'Tres carnes, tres quesos y salsa de la casa. Sin verduras que estorben.',
      stack: ['salsa', 'queso', 'carne', 'queso', 'carne', 'queso', 'carne'] },
    { id: 'huerta', cat: 'hamburguesas', name: 'Verde Huerta', price: 145, tag: 'Vegetariana', tone: '#9DBA6A',
      desc: 'Medallón de frijol negro y hongo, aguacate, hongos al ajillo, lechuga y jitomate.',
      stack: ['salsa', 'aguacate', 'hongos', 'carne_veg', 'lechuga', 'jitomate'] },
    { id: 'clasica', cat: 'hamburguesas', name: 'Clásica Sencilla', price: 109, tone: '#E9C99A',
      desc: 'Una carne, un queso, lechuga, jitomate y salsa de la casa. El punto de partida.',
      stack: ['salsa', 'lechuga', 'jitomate', 'queso', 'carne'] },

    { id: 'combo-comal', cat: 'combos', name: 'Combo La Comal', price: 219, tag: 'Ahorras $28', tone: '#F1B31C',
      desc: 'La Comal, papas del comal y una bebida a elegir.', burger: 'la-comal', art: 'combo', drinkChoice: true },
    { id: 'combo-pastor', cat: 'combos', name: 'Combo Pastor', price: 225, tag: 'Ahorras $32', tone: '#F08A3E',
      desc: 'Pastor Smash, papas del comal y una bebida a elegir.', burger: 'pastor', art: 'combo', drinkChoice: true },
    { id: 'combo-clasico', cat: 'combos', name: 'Combo Clásico', price: 169, tag: 'Ahorras $38', tone: '#E9C99A',
      desc: 'Clásica Sencilla, papas del comal y una bebida a elegir.', burger: 'clasica', art: 'combo', drinkChoice: true },
    { id: 'combo-dos', cat: 'combos', name: 'Combo Para Dos', price: 349, tag: 'Para dos', tone: '#E4583A',
      desc: 'Dos Clásicas, papas con queso y jalapeño para compartir y dos bebidas a elegir.', burger: 'clasica', burgers: 2, art: 'duo', drinkChoice: true },

    { id: 'papas', cat: 'papas', name: 'Papas del comal', price: 59, tone: '#F1B31C', art: 'fries',
      desc: 'Corte grueso, doble fritura y sal de grano.' },
    { id: 'papas-queso', cat: 'papas', name: 'Papas con queso y jalapeño', price: 79, tag: 'Picante', tone: '#E4583A', art: 'friesCheese',
      desc: 'Bañadas en queso fundido con jalapeño en rodajas.' },
    { id: 'aros', cat: 'papas', name: 'Aros de cebolla', price: 69, tone: '#C9A27A', art: 'rings',
      desc: 'Cebolla blanca en tempura de cerveza, con salsa de la casa.' },
    { id: 'camote', cat: 'papas', name: 'Papas de camote', price: 75, tone: '#F08A3E', art: 'friesSweet',
      desc: 'Camote naranja con sal de chile y limón.' },

    { id: 'jamaica', cat: 'bebidas', name: 'Agua de jamaica', price: 39, tone: '#E9A7A0', art: 'cup', liquid: '#9E1B32',
      desc: 'Flor de jamaica de Guerrero, poco dulce. 500 ml.' },
    { id: 'horchata', cat: 'bebidas', name: 'Horchata', price: 39, tone: '#E9DCC4', art: 'cup', liquid: '#F3E9D6',
      desc: 'Arroz, canela y vainilla. 500 ml.' },
    { id: 'refresco', cat: 'bebidas', name: 'Refresco de vidrio', price: 35, tone: '#C9A27A', art: 'bottle',
      desc: 'Cola, toronja o manzana, bien frío. 355 ml.' },
    { id: 'limonada', cat: 'bebidas', name: 'Limonada mineral', price: 45, tone: '#C8D88A', art: 'cup', liquid: '#D9E78E',
      desc: 'Limón recién exprimido con agua mineral. 500 ml.' },

    { id: 'malteada', cat: 'postres', name: 'Malteada de cajeta', price: 79, tag: 'Favorita', tone: '#E0B07C', art: 'shake',
      desc: 'Helado de vainilla, cajeta de Celaya y crema batida.' },
    { id: 'pay', cat: 'postres', name: 'Pay de limón', price: 55, tone: '#D9E3A0', art: 'pie',
      desc: 'Base de galleta, relleno de limón y merengue tostado.' },
    { id: 'churros', cat: 'postres', name: 'Churros con cajeta', price: 59, tone: '#E9C99A', art: 'churros',
      desc: 'Tres churros recién hechos con azúcar y canela.' }
  ],

  branches: [
    { id: 'roma', name: 'Comal Roma', street: 'Calle Colima', district: 'Roma Norte', hours: '12:00 – 23:00', open: true,
      colonias: ['Roma Norte', 'Roma Sur', 'Condesa', 'Hipódromo', 'Juárez'] },
    { id: 'narvarte', name: 'Comal Narvarte', street: 'Calle Pitágoras', district: 'Narvarte Poniente', hours: '12:00 – 22:30', open: true,
      colonias: ['Narvarte Poniente', 'Narvarte Oriente', 'Del Valle Norte', 'Del Valle Centro', 'Piedad Narvarte'] },
    { id: 'coyoacan', name: 'Comal Coyoacán', street: 'Avenida México', district: 'Del Carmen, Coyoacán', hours: '13:00 – 22:00', open: true,
      colonias: ['Del Carmen', 'Santa Catarina', 'Barrio de San Lucas', 'Villa Coyoacán', 'Parque San Andrés'] }
  ],

  /* Cuentas demo: las contraseñas se cifran (PBKDF2) al sembrar; nunca se guardan en claro. */
  users: [
    { id: 'u-cliente', role: 'cliente', name: 'Luis Quintero', email: 'cliente@comal.example', password: 'comal123', phone: '' },
    { id: 'u-sucursal', role: 'sucursal', name: 'Cocina Roma', email: 'sucursal@comal.example', password: 'comal123', branchId: 'roma' },
    { id: 'u-reparto', role: 'repartidor', name: 'Iván Reparto', email: 'reparto@comal.example', password: 'comal123', branchId: 'roma' },
    { id: 'u-admin', role: 'admin', name: 'Administración', email: 'admin@comal.example', password: 'comal123' }
  ]
};
