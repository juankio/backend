import { db } from '../config/database.js';
import { users } from '../../schema.js';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'artisan_super_secret_dev_key';

export const register = async (req, res) => {
  const { name, email, password, address } = req.body;
  try {
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) return res.status(400).json({ success: false, message: 'El correo ya está registrado' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await db.insert(users).values({
      name, email, password: hashedPassword, address, role: 'customer'
    }).returning();

    const token = jwt.sign({ id: newUser[0].id, role: newUser[0].role, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, token, user: { id: newUser[0].id, name, email, role: 'customer' } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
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
};
