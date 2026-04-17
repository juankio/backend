import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { products } from './schema.js';
import { eq } from 'drizzle-orm';
import Stripe from 'stripe';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Setup SQLite, Drizzle y Stripe
const sqlite = new Database('sqlite.db');
const db = drizzle(sqlite);
// Usamos key de prueba por defecto si no existe en env
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_51MockKey...'); 

// API Productos
app.get('/api/products', async (req, res) => {
  try {
    const allProducts = await db.select().from(products);
    res.json({ success: true, data: allProducts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// API Meshy (Simulado / Preparado para producción)
app.post('/api/generate-3d', async (req, res) => {
  const { productId, imageUrl } = req.body;

  if (!productId || !imageUrl) {
    return res.status(400).json({ success: false, message: 'Falta productId o imageUrl' });
  }

  // --- MODO SIMULACIÓN ---
  await new Promise(r => setTimeout(r, 3000));
  const fallbackGlb = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DamagedHelmet/glTF-Binary/DamagedHelmet.glb';
  
  await db.update(products).set({ model3DUrl: fallbackGlb, status: 'ready' }).where(eq(products.id, productId));
  res.json({ success: true, glbUrl: fallbackGlb, message: "Modo simulado activo" });
});

// API Stripe - Crear Intención de Pago
app.post('/api/create-payment-intent', async (req, res) => {
  const { productId } = req.body;

  try {
    // 1. Siempre buscar el precio real en la base de datos (seguridad)
    const product = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    
    if (product.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado' });
    }

    // 2. Crear la intención en Stripe
    // Usamos el `product[0].price` que ya está guardado en centavos
    const paymentIntent = await stripe.paymentIntents.create({
      amount: product[0].price,
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
    });

    // 3. Devolver el client_secret al frontend
    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error("Stripe Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Seed básico
app.post('/api/seed', async (req, res) => {
  try {
    await db.delete(products); 
    const seeds = [
      {
        name: 'The Artisan Oak Chair',
        price: 85000, 
        description: 'Crafted from solid oak wood, blending traditional joinery with modern minimalism.',
        coverImage: 'https://images.unsplash.com/photo-1592078615290-033ee584e267?q=80&w=1000&auto=format&fit=crop',
        model3DUrl: null,
        stock: 5
      },
      {
        name: 'Walnut Lounge Chair',
        price: 120000,
        description: 'Deep walnut tones and ergonomic curves make this a masterpiece of comfort.',
        coverImage: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?q=80&w=1000&auto=format&fit=crop',
        model3DUrl: null,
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
  console.log(`Backend SQLite+Drizzle+Stripe running on port ${PORT}`);
});