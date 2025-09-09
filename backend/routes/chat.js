const express = require('express');
const Message = require('../models/Message');
const User = require('../models/User');
const auth = require('../middleware/auth');
const aiService = require('../services/aiService');
const Conversation = require('../models/Conversation');

const router = express.Router();

// List conversations for current user
router.get('/conversations', auth, async (req, res) => {
  try {
    const convos = await Conversation.find({ owner: req.userId }).sort({ updatedAt: -1 });
    res.json(convos);
  } catch (error) {
    console.error('List conversations error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create conversation
router.post('/conversations', auth, async (req, res) => {
  try {
    const { title } = req.body;
    const convo = new Conversation({ owner: req.userId, title: title?.trim() || 'New chat' });
    await convo.save();
    res.status(201).json(convo);
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get messages for a room (backwards compat) or by conversationId
router.get('/messages/:roomOrConversationId', auth, async (req, res) => {
  try {
    const { roomOrConversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const filter = roomOrConversationId === 'general'
      ? { roomId: 'general' }
      : { roomId: `convo:${roomOrConversationId}` };

    const messages = await Message.find(filter)
      .populate('sender', 'username avatar')
      .sort({ timestamp: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    res.json({
      messages: messages.reverse(),
      currentPage: page,
      totalPages: Math.ceil(await Message.countDocuments(filter) / limit)
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send message (supports conversationId)
router.post('/send', auth, async (req, res) => {
  try {
    const { content, roomId, conversationId, type = 'text' } = req.body;

    if (!content) {
      return res.status(400).json({ message: 'Content is required' });
    }

    const resolvedRoomId = conversationId ? `convo:${conversationId}` : (roomId || 'general');

    const message = new Message({
      sender: req.userId,
      content,
      roomId: resolvedRoomId,
      type
    });

    await message.save();
    await message.populate('sender', 'username avatar');

    if (conversationId) {
      await Conversation.findOneAndUpdate({ _id: conversationId, owner: req.userId }, { updatedAt: new Date() });
    }

    res.status(201).json({
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get AI response
router.post('/ai-response', auth, async (req, res) => {
  try {
    const { message, conversationHistory = [], conversationId } = req.body;

    if (!message) {
      return res.status(400).json({ message: 'Message is required' });
    }

    // Get AI response
    const aiResponse = await aiService.getAIResponse(message, conversationHistory);

    // Persist AI response in the correct room so history loads
    try {
      // Ensure a bot user exists
      let botUser = await User.findOne({ email: 'ai-assistant@system.local' });
      if (!botUser) {
        botUser = new User({
          username: 'AI Assistant',
          email: 'ai-assistant@system.local',
          password: 'UseAStrongRandomPassword123!@#',
          avatar: 'https://via.placeholder.com/150/10b981/FFFFFF?text=AI'
        });
        await botUser.save();
      }

      const truncated = String(aiResponse || '').slice(0, 4000);
      const botMessage = new Message({
        sender: botUser._id,
        content: truncated,
        roomId: conversationId ? `convo:${conversationId}` : 'general',
        type: 'text'
      });
      await botMessage.save();

      if (conversationId) {
        await Conversation.findOneAndUpdate({ _id: conversationId, owner: req.userId }, { updatedAt: new Date() });
      }
    } catch (persistError) {
      console.error('Failed to persist AI response message:', persistError);
    }

    res.json({
      message: 'AI response generated successfully',
      response: aiResponse
    });
  } catch (error) {
    console.error('AI response error:', error);
    res.status(500).json({ message: 'Server error generating AI response' });
  }
});

// Get online users
router.get('/users/online', auth, async (req, res) => {
  try {
    const onlineUsers = await User.find({ isOnline: true })
      .select('username avatar isOnline lastSeen')
      .sort({ lastSeen: -1 });

    res.json(onlineUsers);
  } catch (error) {
    console.error('Get online users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Search messages
router.get('/search', auth, async (req, res) => {
  try {
    const { query, roomId } = req.query;

    if (!query) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const searchQuery = {
      content: { $regex: query, $options: 'i' }
    };

    if (roomId) {
      searchQuery.roomId = roomId;
    }

    const messages = await Message.find(searchQuery)
      .populate('sender', 'username avatar')
      .sort({ timestamp: -1 })
      .limit(20);

    res.json(messages);
  } catch (error) {
    console.error('Search messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
