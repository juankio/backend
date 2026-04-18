import { db } from '../config/database.js';
import { stripe } from '../config/stripe.js';
import { products, orders } from '../../schema.js';
import { eq } from 'drizzle-orm';

export const createPaymentIntent = async (req, res) => {
  const { productId, customerDetails, userId } = req.body;

  try {
    const product = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    
    if (product.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado' });
    }

    if (product[0].stock <= 0) {
      return res.status(400).json({ success: false, message: 'Producto agotado' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: product[0].price,
      currency: 'cop',
      automatic_payment_methods: { enabled: true },
    });

    if (customerDetails) {
      await db.insert(orders).values({
        productId: product[0].id,
        userId: userId || null,
        customerEmail: customerDetails.email,
        customerName: customerDetails.name,
        customerAddress: customerDetails.address,
        total: product[0].price,
        status: 'paid' 
      });
      await db.update(products).set({ stock: product[0].stock - 1 }).where(eq(products.id, product[0].id));
    }

    res.json({ success: true, clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error("Stripe Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
