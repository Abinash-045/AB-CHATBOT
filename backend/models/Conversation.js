const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    trim: true,
    default: 'New chat'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Conversation', conversationSchema);






