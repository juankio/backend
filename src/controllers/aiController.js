import { db } from '../config/database.js';
import { products } from '../../schema.js';
import { eq } from 'drizzle-orm';

export const generate3D = async (req, res) => {
  const { productId, imageUrl } = req.body;

  if (!productId || !imageUrl) {
    return res.status(400).json({ success: false, message: 'Falta productId o imageUrl' });
  }

  const MESHY_API_KEY = process.env.MESHY_API_KEY;

  if (!MESHY_API_KEY) {
    console.log("MESHY_API_KEY no detectada. Usando fallback de simulación.");
    await new Promise(r => setTimeout(r, 3000));
    const fallbackGlb = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/SheenChair/glTF-Binary/SheenChair.glb';
    await db.update(products).set({ model3DUrl: fallbackGlb, status: 'ready' }).where(eq(products.id, productId));
    return res.json({ success: true, glbUrl: fallbackGlb, message: "Modo simulado activo (Falta API KEY)" });
  }

  try {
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

    if (!createResponse.ok) throw new Error(createData.message || 'Error al iniciar tarea en Meshy');

    const taskId = createData.result;
    console.log(`Tarea iniciada con éxito. Task ID: ${taskId}`);

    let glbUrl = null;
    let attempts = 0;
    const maxAttempts = 24; 

    while (attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, 5000)); 
      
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

    if (!glbUrl) throw new Error('Tiempo de espera agotado para la generación 3D.');

    await db.update(products).set({ model3DUrl: glbUrl, status: 'ready' }).where(eq(products.id, productId));
    res.json({ success: true, glbUrl, message: "Modelo 3D generado por IA con éxito" });

  } catch (error) {
    console.error("Error en Meshy AI:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
