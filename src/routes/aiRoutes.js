import express from 'express';
import { generate3D } from '../controllers/aiController.js';

const router = express.Router();
router.post('/generate-3d', generate3D);

export default router;
