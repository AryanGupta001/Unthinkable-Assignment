require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const Faq = require('../models/Faq');

async function seed() {
  try {
    await mongoose.connect(config.MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('Connected to MongoDB for seeding.');

    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/faqs.json'), 'utf8'));
    // remove existing faqs (optional)
    await Faq.deleteMany({});
    await Faq.insertMany(data);
    console.log('Seeded FAQs:', data.length);

    process.exit(0);
  } catch (err) {
    console.error('Seeding error', err);
    process.exit(1);
  }
}
seed();
