import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import bcrypt from 'bcryptjs';

import { db } from './src/config/database.js';
import { products, users } from './schema.js';

import authRoutes from './src/routes/authRoutes.js';
import productRoutes from './src/routes/productRoutes.js';
import orderRoutes from './src/routes/orderRoutes.js';
import aiRoutes from './src/routes/aiRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middlewares
app.use(helmet()); // Set security HTTP headers
app.use(cors()); // Enable CORS
app.use(express.json({ limit: '10kb' })); // Body parser with limit
app.use(hpp()); // Prevent HTTP Parameter Pollution

// Rate Limiting (100 requests per 15 minutes)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100, 
  message: 'Demasiadas peticiones desde esta IP, intenta de nuevo más tarde'
});
app.use('/api/', limiter);

// Routes
app.use('/api', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', aiRoutes);

// Seed básico expandido - Adaptado para Colombia (COP)
app.post('/api/seed', async (req, res) => {
  try {
    await db.delete(products); 
    await db.delete(users); 

    const hashedAdmin = await bcrypt.hash('admin123', 10);
    const hashedUser = await bcrypt.hash('123456', 10);

    await db.insert(users).values([
      { name: 'Admin', email: 'admin@artisan.com', password: hashedAdmin, role: 'admin' },
      { name: 'Juan Perez', email: 'juan@colombia.com', password: hashedUser, address: 'Cra 15 # 45-20, Bogotá', role: 'customer' }
    ]);

    const seeds = [
      {
        name: 'The Artisan Oak Chair',
        price: 850000, 
        description: 'Hecha de roble macizo, combinando uniones tradicionales con minimalismo moderno.',
        material: 'Roble macizo',
        dimensions: '82cm x 54cm x 50cm',
        coverImage: 'https://images.unsplash.com/photo-1592078615290-033ee584e267?q=80&w=1000&auto=format&fit=crop',
        model3DUrl: null,
        stock: 5
      },
      {
        name: 'Walnut Lounge Chair',
        price: 1200000,
        description: 'Tonos oscuros de nogal y curvas ergonómicas la convierten en una obra maestra del confort.',
        material: 'Nogal oscuro',
        dimensions: '90cm x 75cm x 80cm',
        coverImage: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?q=80&w=1000&auto=format&fit=crop',
        model3DUrl: null,
        stock: 2
      },
      {
        name: 'Mesa de Centro Rústica',
        price: 450000,
        description: 'Mesa de centro con bordes naturales, perfecta para un ambiente cálido.',
        material: 'Teca recuperada',
        dimensions: '120cm x 60cm x 40cm',
        coverImage: 'https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?q=80&w=1000&auto=format&fit=crop',
        model3DUrl: null,
        stock: 10
      }
    ];
    await db.insert(products).values(seeds);
    res.json({ success: true, message: 'Base de datos poblada para Colombia con usuarios y productos exitosamente' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', secure: true }));

app.listen(PORT, () => {
  console.log(`Backend (Secure & Modular) running on port ${PORT}`);
});
