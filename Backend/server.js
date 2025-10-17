
// server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); // <-- add

const config = require('./src/config');

const chatRoutes = require('./src/routes/chat');
const faqRoutes = require('./src/routes/faq');

const app = express();

// CORS - allow all origins (dev)
app.use(cors());

// Useful: parse JSON
app.use(express.json());

// your routes
app.use('/api/chat', chatRoutes);
app.use('/api/faq', faqRoutes);

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await mongoose.connect(config.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Connected to MongoDB.');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error('Startup error:', err);
    process.exit(1);
  }
}
start();
