import { sqliteTable, integer, text, real } from 'drizzle-orm/sqlite-core';

export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  price: integer('price').notNull(), // en centavos
  description: text('description'),
  coverImage: text('cover_image'),
  model3DUrl: text('model_3d_url'), // null si no tiene 3D
  status: text('status').default('ready'),
  stock: integer('stock').default(0)
});