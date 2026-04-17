import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { products } from './schema.js';

const sqlite = new Database('sqlite.db');
const db = drizzle(sqlite);

async function run() {
  // Limpiar e insertar
  await db.delete(products);
  await db.insert(products).values([
    {
      name: 'The Artisan Oak Chair',
      price: 85000, 
      description: 'Crafted from solid oak wood, blending traditional joinery with modern minimalism.',
      coverImage: '/images/chair-cover.jpg',
      model3DUrl: '/models/chair.glb',
      stock: 5
    },
    {
      name: 'Walnut Lounge Chair',
      price: 120000,
      description: 'Deep walnut tones and ergonomic curves make this a masterpiece of comfort.',
      coverImage: '/images/lounge-cover.jpg',
      model3DUrl: '/models/lounge.glb',
      stock: 2
    }
  ]);

  // Consultar
  const allProducts = await db.select().from(products);
  console.log(JSON.stringify(allProducts, null, 2));
}

run();