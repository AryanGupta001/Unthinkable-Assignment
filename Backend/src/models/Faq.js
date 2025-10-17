const mongoose = require('mongoose');

const FaqSchema = new mongoose.Schema({
  q: { type: String, required: true },
  a: { type: String, required: true },
  tags: [String]
});

module.exports = mongoose.model('Faq', FaqSchema);
