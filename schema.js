import { sqliteTable, integer, text, real } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name'),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  address: text('address'),
  role: text('role').default('customer') // 'customer' o 'admin'
});

export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  price: integer('price').notNull(), // en COP
  description: text('description'),
  material: text('material'), // Ej. Roble, Nogal
  dimensions: text('dimensions'), // Ej. "80cm x 60cm x 45cm"
  coverImage: text('cover_image'),
  model3DUrl: text('model_3d_url'), // null si no tiene 3D
  status: text('status').default('ready'),
  stock: integer('stock').default(0)
});

export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id').references(() => products.id),
  userId: integer('user_id').references(() => users.id), // Nullable si compran como invitados, pero ahora es ideal que se registren
  customerEmail: text('customer_email').notNull(),
  customerName: text('customer_name'),
  customerAddress: text('customer_address'),
  total: integer('total').notNull(),
  status: text('status').default('paid'), // paid, shipped, delivered
  createdAt: integer('created_at').default(Date.now())
});