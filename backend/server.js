import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not configured');
    }

    await connectDatabase();
    console.log(`MongoDB connected: ${mongoose.connection.host}`);

    app.listen(PORT, () => {
      console.log(`ServicePilot API running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`Unable to start ServicePilot API: ${error.message}`);
    process.exit(1);
  }
}

startServer();
