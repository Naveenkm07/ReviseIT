// Import necessary packages
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Initialize Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // for parsing application/json

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/quizzes', require('./routes/quizzes'));

// 404 Error Handler
app.use((req, res, next) => {
  res.status(404).json({ message: 'Not Found' });
});

// Environment variables
const PORT = process.env.PORT || 5000;
// Fall back to localhost when no explicit Mongo connection string is provided.
const DEFAULT_URI = 'mongodb://127.0.0.1:27017/revisiondb';
const MONGO_URI = process.env.MONGO_URI || DEFAULT_URI;
const mongoOptions = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
};

let memoryServer;

const connectDatabase = async () => {
  try {
    await mongoose.connect(MONGO_URI, mongoOptions);
    console.log(`MongoDB connected successfully (${MONGO_URI}).`);
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    if (!process.env.MONGO_URI) {
      console.warn(
        'Local MongoDB not available. Bootstrapping an in-memory instance for development...'
      );
      memoryServer = await MongoMemoryServer.create();
      const tempUri = memoryServer.getUri();
      await mongoose.connect(tempUri, mongoOptions);
      console.log('In-memory MongoDB started successfully.');
    } else {
      throw error;
    }
  }
};

const startServer = async () => {
  try {
    await connectDatabase();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

const gracefulShutdown = async () => {
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
  }
  process.exit(0);
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

startServer();

module.exports = app; // for testing purposes
