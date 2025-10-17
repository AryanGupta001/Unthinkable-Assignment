const express = require('express');
const router = express.Router();
const Faq = require('../models/Faq');

// GET all FAQs
router.get('/', async (req, res) => {
  const q = req.query.q;
  if (q) {
    // simple text search (very basic)
    const regex = new RegExp(q, 'i');
    const faqs = await Faq.find({ $or: [{ q: regex }, { a: regex }, { tags: regex }] }).limit(50);
    return res.json(faqs);
  }
  const faqs = await Faq.find().limit(200);
  res.json(faqs);
});

module.exports = router;
