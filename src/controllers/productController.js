import { db } from '../config/database.js';
import { products } from '../../schema.js';
import { eq } from 'drizzle-orm';

export const getProducts = async (req, res) => {
  try {
    const allProducts = await db.select().from(products);
    res.json({ success: true, data: allProducts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await db.select().from(products).where(eq(products.id, Number(req.params.id))).limit(1);
    if (product.length === 0) return res.status(404).json({ success: false, message: 'Producto no encontrado' });
    res.json({ success: true, data: product[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    const result = await db.insert(products).values(req.body).returning();
    res.json({ success: true, data: result[0] });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const result = await db.update(products).set(req.body).where(eq(products.id, Number(req.params.id))).returning();
    res.json({ success: true, data: result[0] });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    await db.delete(products).where(eq(products.id, Number(req.params.id)));
    res.json({ success: true, message: 'Producto eliminado correctamente' });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
};
