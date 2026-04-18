import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { products, users, orders } from './schema.js';
import { eq } from 'drizzle-orm';
import Stripe from 'stripe';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'artisan_super_secret_dev_key';

// Setup SQLite, Drizzle y Stripe
const sqlite = new Database('sqlite.db');
const db = drizzle(sqlite);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_51MockKey...'); 

// === AUTH ===
app.post('/api/register', async (req, res) => {
  const { name, email, password, address } = req.body;
  try {
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) return res.status(400).json({ success: false, message: 'El correo ya está registrado' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await db.insert(users).values({
      name,
      email,
      password: hashedPassword,
      address,
      role: 'customer' // Por defecto
    }).returning();

    const token = jwt.sign({ id: newUser[0].id, role: newUser[0].role, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, token, user: { id: newUser[0].id, name, email, role: 'customer' } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (user.length === 0) return res.status(401).json({ success: false, message: 'Credenciales inválidas' });

    const isMatch = await bcrypt.compare(password, user[0].password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Credenciales inválidas' });

    const token = jwt.sign({ id: user[0].id, role: user[0].role, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ 
      success: true, 
      token, 
      user: { id: user[0].id, name: user[0].name, email: user[0].email, role: user[0].role, address: user[0].address } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Middleware de autenticación básico
const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ success: false, message: 'No autorizado' });
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch(e) {
    return res.status(401).json({ success: false, message: 'Token inválido' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Acceso denegado (Admin)' });
  next();
};

// === PRODUCTOS ===
app.get('/api/products', async (req, res) => {
  try {
    const allProducts = await db.select().from(products);
    res.json({ success: true, data: allProducts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Obtener 1 producto
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.select().from(products).where(eq(products.id, Number(req.params.id))).limit(1);
    if (product.length === 0) return res.status(404).json({ success: false, message: 'No encontrado' });
    res.json({ success: true, data: product[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Crear Producto (Solo Admin)
app.post('/api/products', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await db.insert(products).values(req.body).returning();
    res.json({ success: true, data: result[0] });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Actualizar Producto (Solo Admin)
app.put('/api/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await db.update(products).set(req.body).where(eq(products.id, Number(req.params.id))).returning();
    res.json({ success: true, data: result[0] });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Eliminar Producto (Solo Admin)
app.delete('/api/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await db.delete(products).where(eq(products.id, Number(req.params.id)));
    res.json({ success: true, message: 'Eliminado correctamente' });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// API Meshy (Real Image-to-3D Generation)
app.post('/api/generate-3d', async (req, res) => {
  const { productId, imageUrl } = req.body;

  if (!productId || !imageUrl) {
    return res.status(400).json({ success: false, message: 'Falta productId o imageUrl' });
  }

  const MESHY_API_KEY = process.env.MESHY_API_KEY;

  if (!MESHY_API_KEY) {
    console.log("MESHY_API_KEY no detectada. Usando fallback de simulación.");
    await new Promise(r => setTimeout(r, 3000));
    // Silla texturizada de Khronos Group en lugar del casco
    const fallbackGlb = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/SheenChair/glTF-Binary/SheenChair.glb';
    await db.update(products).set({ model3DUrl: fallbackGlb, status: 'ready' }).where(eq(products.id, productId));
    return res.json({ success: true, glbUrl: fallbackGlb, message: "Modo simulado activo (Falta API KEY)" });
  }

  try {
    // 1. Enviar imagen a Meshy AI
    console.log("Enviando imagen a Meshy AI...", imageUrl);
    const createResponse = await fetch('https://api.meshy.ai/v1/image-to-3d', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${MESHY_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        image_url: imageUrl,
        enable_pbr: true,
      })
    });

    const createData = await createResponse.json();

    if (!createResponse.ok) {
      throw new Error(createData.message || 'Error al iniciar tarea en Meshy');
    }

    const taskId = createData.result;
    console.log(`Tarea iniciada con éxito. Task ID: ${taskId}`);

    // 2. Polling (Preguntar a Meshy cada 5 segundos si ya terminó de "esculpir" el 3D)
    let glbUrl = null;
    let attempts = 0;
    const maxAttempts = 24; // Esperar máximo 2 minutos (24 * 5s)

    while (attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, 5000)); // Esperar 5 seg
      
      const pollResponse = await fetch(`https://api.meshy.ai/v1/image-to-3d/${taskId}`, {
        headers: { 'Authorization': `Bearer ${MESHY_API_KEY}` }
      });
      
      const pollData = await pollResponse.json();
      console.log(`Estado de la tarea ${taskId}: ${pollData.status}`);

      if (pollData.status === 'SUCCEEDED') {
        glbUrl = pollData.model_urls.glb;
        break;
      } else if (pollData.status === 'FAILED' || pollData.status === 'EXPIRED') {
        throw new Error('La IA falló al generar el modelo 3D de esta imagen.');
      }
      
      attempts++;
    }

    if (!glbUrl) {
      throw new Error('Tiempo de espera agotado para la generación 3D.');
    }

    // 3. Guardar la URL del modelo 3D final en la base de datos
    await db.update(products).set({ model3DUrl: glbUrl, status: 'ready' }).where(eq(products.id, productId));
    
    res.json({ success: true, glbUrl, message: "Modelo 3D generado por IA con éxito" });

  } catch (error) {
    console.error("Error en Meshy AI:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// === PASARELA ===
app.post('/api/create-payment-intent', async (req, res) => {
  const { productId, customerDetails, userId } = req.body;

  try {
    // 1. Buscar precio real
    const product = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    
    if (product.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado' });
    }

    // 2. Crear intención en Stripe (simulada o real)
    const paymentIntent = await stripe.paymentIntents.create({
      amount: product[0].price,
      currency: 'cop',
      automatic_payment_methods: { enabled: true },
    });

    // 3. Crear orden en BD temporalmente
    if (customerDetails) {
      await db.insert(orders).values({
        productId: product[0].id,
        userId: userId || null,
        customerEmail: customerDetails.email,
        customerName: customerDetails.name,
        customerAddress: customerDetails.address,
        total: product[0].price,
        status: 'paid' // Simulando que el pago fue directo y exitoso
      });
      // Restar stock
      await db.update(products).set({ stock: product[0].stock - 1 }).where(eq(products.id, product[0].id));
    }

    // 4. Devolver client_secret
    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error("Stripe Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Seed básico expandido - Adaptado para Colombia (COP)
app.post('/api/seed', async (req, res) => {
  try {
    await db.delete(products); 
    await db.delete(users); 

    // Crear Admin y Customer de prueba
    const hashedAdmin = await bcrypt.hash('admin123', 10);
    const hashedUser = await bcrypt.hash('123456', 10);

    await db.insert(users).values([
      { name: 'Admin', email: 'admin@artisan.com', password: hashedAdmin, role: 'admin' },
      { name: 'Juan Perez', email: 'juan@colombia.com', password: hashedUser, address: 'Cra 15 # 45-20, Bogotá', role: 'customer' }
    ]);

    // Productos en pesos colombianos (COP). Stripe maneja COP como enteros, ej: 1.200.000 es 1200000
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

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Backend SQLite+Drizzle+Stripe running on port ${PORT}`);
});