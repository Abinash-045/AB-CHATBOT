const axios = require('axios');

class AIService {
  constructor() {
    this.openaiApiKey = process.env.OPENAI_API_KEY;
    this.huggingFaceApiKey = process.env.HUGGINGFACE_API_KEY;
    this.geminiApiKey = process.env.GEMINI_API_KEY;
  }

  // OpenAI API integration
  async getOpenAIResponse(message, conversationHistory = []) {
    if (!this.openaiApiKey) {
      return this.getFallbackResponse(message);
    }

    try {
      const messages = [
        {
          role: 'system',
          content:
            'You are a helpful, knowledgeable, and friendly AI assistant. Be conversational, detailed, and engaging.'
        },
        ...conversationHistory.slice(-10), // Keep last 10 messages for context
        {
          role: 'user',
          content: message
        }
      ];

      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-3.5-turbo',
          messages,
          max_tokens: 1000,
          temperature: 0.7,
          top_p: 1,
          frequency_penalty: 0,
          presence_penalty: 0
        },
        {
          headers: {
            Authorization: `Bearer ${this.openaiApiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.choices?.[0]?.message?.content?.trim() || this.getFallbackResponse(message);
    } catch (error) {
      console.error('OpenAI API Error:', error.response?.data || error.message);
      return this.getFallbackResponse(message);
    }
  }

  // Hugging Face API integration (text-generation)
  async getHuggingFaceResponse(message) {
    if (!this.huggingFaceApiKey) {
      return this.getFallbackResponse(message);
    }

    try {
      const response = await axios.post(
        // Use a public text-generation model that works widely
        'https://api-inference.huggingface.co/models/distilgpt2?wait_for_model=true',
        {
          inputs: message,
          parameters: {
            max_new_tokens: 200,
            temperature: 0.7,
            do_sample: true,
            return_full_text: false
          }
        },
        {
          headers: {
            Authorization: `Bearer ${this.huggingFaceApiKey}`,
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          timeout: 20000
        }
      );

      const data = response.data;
      // Typical HF text-generation returns an array with { generated_text }
      if (Array.isArray(data) && data.length > 0 && typeof data[0]?.generated_text === 'string') {
        return data[0].generated_text.trim();
      }
      if (data && typeof data.generated_text === 'string') {
        return data.generated_text.trim();
      }

      return this.getFallbackResponse(message);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;
      console.error('Hugging Face API Error:', {
        status,
        data,
        message: error.message,
        url: 'https://api-inference.huggingface.co/models/distilgpt2?wait_for_model=true'
      });

      // Graceful messages for common setup issues
      if (status === 401) {
        return 'Hugging Face says: Unauthorized (invalid token). Please update HUGGINGFACE_API_KEY and restart.';
      }
      if (status === 404) {
        return 'Hugging Face model endpoint returned 404 (Not Found). Double-check the model path and your token permissions.';
      }

      return this.getFallbackResponse(message);
    }
  }

  // Google Gemini API integration
  async getGeminiResponse(message, conversationHistory = []) {
    if (!this.geminiApiKey) {
      return this.getFallbackResponse(message);
    }

    try {
      const systemInstruction = {
        role: 'user',
        parts: [
          {
            text:
              "You are a helpful, knowledgeable, and friendly AI assistant. Be conversational, detailed, and engaging."
          }
        ]
      };

      const historyParts = (conversationHistory || [])
        .slice(-10)
        .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }]}));

      const userTurn = { role: 'user', parts: [{ text: String(message) }] };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.geminiApiKey}`;
      const response = await axios.post(
        url,
        {
          contents: [systemInstruction, ...historyParts, userTurn]
        },
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          timeout: 20000
        }
      );

      const candidates = response.data?.candidates;
      const text = candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === 'string' && text.trim().length > 0) {
        return text.trim();
      }
      return this.getFallbackResponse(message);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;
      console.error('Gemini API Error:', { status, data, message: error.message });
      if (status === 401 || status === 403) {
        return 'Gemini says: Unauthorized/Forbidden. Please verify GEMINI_API_KEY and API access.';
      }
      return this.getFallbackResponse(message);
    }
  }

  // Free AI API alternatives (best-effort; may fail)
  async getFreeAIResponse(message) {
    try {
      const response = await axios.post(
        'https://api.freeai.com/v1/chat',
        {
          message: message,
          model: 'gpt-3.5-turbo',
          max_tokens: 500
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      return response.data.response || this.getFallbackResponse(message);
    } catch (error) {
      console.error('Free AI API Error:', error.message);
      return this.getFallbackResponse(message);
    }
  }

  // Enhanced fallback response system
  getFallbackResponse(message) {
    const input = String(message || '').toLowerCase();

    if (input.includes('hello') || input.includes('hi') || input.includes('hey')) {
      return "Hello! I'm your AI assistant. How can I help you today?";
    }
    if (input.includes('javascript') || input.includes('js')) {
      return "JavaScript powers the web. Want help with a concept or snippet?";
    }
    if (input.includes('python')) {
      return 'Python is great for data, web, and automation. What are you building?';
    }
    if (input.includes('react')) {
      return 'React builds interactive UIs with components and hooks. Need examples?';
    }
    if (input.includes('programming') || input.includes('coding')) {
      return 'Programming blends logic and creativity. What problem are you tackling?';
    }
    if (input.includes('help')) {
      return "I'm here to help with programming, tech, learning, and more. What specifically?";
    }

    const responses = [
      "That's interesting! Can you share more details?",
      "Happy to help—what's the exact goal or error?",
      'Tell me a bit more so I can give a precise answer.'
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  // Main method to get AI response
  async getAIResponse(message, conversationHistory = []) {
    if (this.geminiApiKey) {
      return await this.getGeminiResponse(message, conversationHistory);
    }
    if (this.openaiApiKey) {
      return await this.getOpenAIResponse(message, conversationHistory);
    }
    if (this.huggingFaceApiKey) {
      return await this.getHuggingFaceResponse(message);
    }
    try {
      return await this.getFreeAIResponse(message);
    } catch (error) {
      console.error('All AI APIs failed, using fallback:', error.message);
      return this.getFallbackResponse(message);
    }
  }
}

module.exports = new AIService();


