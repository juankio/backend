import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { products } from './schema.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Setup SQLite and Drizzle
const sqlite = new Database('sqlite.db');
const db = drizzle(sqlite);

// Rutas API
app.get('/api/products', async (req, res) => {
  try {
    const allProducts = await db.select().from(products);
    res.json({ success: true, data: allProducts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Seed básico
app.post('/api/seed', async (req, res) => {
  try {
    await db.delete(products); // Limpia tabla
    const seeds = [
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
    ];
    await db.insert(products).values(seeds);
    res.json({ success: true, message: 'Seeded successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Backend SQLite+Drizzle running on port ${PORT}`);
});