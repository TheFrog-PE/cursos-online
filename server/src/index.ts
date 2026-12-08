import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

import helmet from 'helmet';
import apiRouter from './routes/api.js';
import { startDemoCleanupJob } from './services/demoCleanup.js';

// Load environment variables
dotenv.config();

// Prevenir caídas no deseadas del servidor ante fallos de conexión a DB / Prisma
process.on('unhandledRejection', (reason) => {
  console.warn('[SERVER WARNING] Promesa no manejada (unhandledRejection):', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[SERVER ERROR] Excepción no capturada (uncaughtException):', err);
});

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// ─── MIDDLEWARES ───
// Security headers
app.use(helmet({
  contentSecurityPolicy: false, // Turn off CSP temporarily if loading external assets like unsplash / vimeo, or configure properly
}));

app.use(cors({
  origin: CLIENT_URL,
  credentials: true // Crucial for signed HTTP cookies delivery
}));
app.use(express.json({ limit: '10mb' })); // Increased limit to support base64 screenshot uploads
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ─── HEALTH CHECK ───
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', service: 'Instituto Peruano de Compliance Web Backend', date: new Date() });
});

// ─── API ROUTER BINDINGS ───
app.use('/api', apiRouter);

// ─── SERVER INITIALIZATION ───
app.listen(PORT, () => {
  const isDemo = process.env.DEMO_MODE !== 'false';
  console.log(`====================================================`);
  console.log(`🟢 Instituto Peruano de Compliance Web Backend running on port ${PORT}`);
  console.log(`📡 CORS enabled for: ${CLIENT_URL}`);
  console.log(`🔌 API endpoint: http://localhost:${PORT}/api`);
  console.log(`🚀 MODO: ${isDemo ? 'DEMO (Límites activos)' : 'PRODUCCIÓN'}`);
  console.log(`====================================================`);
  
  if (!process.env.JWT_SECRET) {
    console.warn(`[WARNING] JWT_SECRET no está configurado en el archivo .env! Usando clave de desarrollo por defecto.`);
  }

  if (isDemo) {
    startDemoCleanupJob();
  }
});
