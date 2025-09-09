import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  TextField,
  IconButton,
  Typography,
  Avatar,
  Chip,
  CircularProgress,
  Tooltip,
  Fade,
  Drawer,
} from '@mui/material';
import {
  Send,
  SmartToy,
  Person,
  Logout,
  Wifi,
  WifiOff,
} from '@mui/icons-material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import MenuIcon from '@mui/icons-material/Menu';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { useThemeMode } from '../contexts/ThemeContext';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import axios from 'axios';

interface Message {
  _id: string;
  content: string;
  sender: {
    _id: string;
    username: string;
    avatar: string;
  };
  timestamp: string;
  type: 'user' | 'bot';
}

interface Conversation {
  _id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
}

const Chat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user, logout, loading } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const { mode, toggleMode } = useThemeMode();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Loaders must be defined before effects that depend on them
  const loadConversations = useCallback(async () => {
    try {
      const res = await axios.get('/api/chat/conversations');
      setConversations(res.data || []);
      if (!activeConversationId && (res.data || []).length > 0) {
        setActiveConversationId(res.data[0]._id);
      }
    } catch (e) {
      console.error('Failed to load conversations:', e);
    }
  }, [activeConversationId]);

  const loadMessages = useCallback(async () => {
    try {
      const path = activeConversationId ? `/api/chat/messages/${activeConversationId}` : '/api/chat/messages/general';
      const response = await axios.get(path);
      const mapped = (response.data.messages || []).map((m: any) => ({
        _id: m._id,
        content: m.content,
        sender: m.sender,
        timestamp: m.timestamp || m.createdAt,
        type: m.sender && (m.sender.username === 'AI Assistant' || m.sender._id === 'bot') ? 'bot' : 'user',
      }));
      setMessages(mapped);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }, [activeConversationId]);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
      return;
    }

    // Join the active room
    if (socket) {
      socket.emit('join-room', activeConversationId ? `convo:${activeConversationId}` : 'general');
      
      socket.on('receive-message', (data) => {
        setMessages(prev => [...prev, data]);
      });
    }

    // Load conversations then messages
    loadConversations().then(() => loadMessages());

    return () => {
      if (socket) {
        socket.off('receive-message');
      }
    };
  }, [user, loading, socket, navigate, activeConversationId, loadConversations, loadMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // (definitions moved above useEffect)

  // Ensure there is an active conversation; auto-create one using first message snippet
  const ensureActiveConversation = async (proposedTitle?: string) => {
    if (activeConversationId) return activeConversationId;
    try {
      const title = (proposedTitle || 'New chat').trim() || 'New chat';
      const res = await axios.post('/api/chat/conversations', { title });
      const created: Conversation = res.data;
      setConversations(prev => [created, ...prev]);
      setActiveConversationId(created._id);
      return created._id as string;
    } catch (err) {
      console.error('Failed to create conversation:', err);
      return null;
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !socket) return;

    // Auto-create/select a conversation like ChatGPT on first send
    const titleFromFirstMessage = inputMessage.trim().slice(0, 60);
    const convoId = await ensureActiveConversation(titleFromFirstMessage);
    if (!convoId) return;

    const userMessage: Message = {
      _id: Date.now().toString(),
      content: inputMessage,
      sender: {
        _id: user!.id,
        username: user!.username,
        avatar: user!.avatar,
      },
      timestamp: new Date().toISOString(),
      type: 'user',
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsTyping(true);

    // Send message via socket
    socket.emit('send-message', {
      content: inputMessage,
      roomId: convoId ? `convo:${convoId}` : 'general',
      sender: userMessage.sender,
      timestamp: userMessage.timestamp,
    });

    // Persist message to backend so history loads on refresh
    try {
      await axios.post('/api/chat/send', {
        content: userMessage.content,
        conversationId: convoId || undefined,
        type: 'text',
      });
    } catch (persistError) {
      console.error('Failed to persist message:', persistError);
    }

    // Simulate AI response
    setTimeout(() => {
      generateAIResponse(inputMessage);
    }, 1000);
  };

  const generateAIResponse = async (userInput: string) => {
    setIsBotTyping(true);
    setIsTyping(false);

    try {
      // Get conversation history for context
      const conversationHistory = messages
        .filter(msg => msg.type === 'user' || msg.type === 'bot')
        .slice(-10) // Last 10 messages
        .map(msg => ({
          role: msg.type === 'user' ? 'user' : 'assistant',
          content: msg.content
        }));

      // Call the AI API
      const response = await axios.post('/api/chat/ai-response', {
        message: userInput,
        conversationHistory,
        conversationId: activeConversationId
      });

      const botResponse = response.data.response;

      const botMessage: Message = {
        _id: Date.now().toString() + '_bot',
        content: botResponse,
        sender: {
          _id: 'bot',
          username: 'AI Assistant',
          avatar: 'https://via.placeholder.com/150/10b981/FFFFFF?text=AI',
        },
        timestamp: new Date().toISOString(),
        type: 'bot',
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (error) {
      console.error('AI response error:', error);
      
      // Fallback response if AI API fails
      const fallbackResponse = "I apologize, but I'm having trouble connecting to the AI service right now. Please try again in a moment, or feel free to ask me something else!";
      
      const botMessage: Message = {
        _id: Date.now().toString() + '_bot',
        content: fallbackResponse,
        sender: {
          _id: 'bot',
          username: 'AI Assistant',
          avatar: 'https://via.placeholder.com/150/10b981/FFFFFF?text=AI',
        },
        timestamp: new Date().toISOString(),
        type: 'bot',
      };

      setMessages(prev => [...prev, botMessage]);
    } finally {
      setIsBotTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Group conversations into date buckets similar to ChatGPT sidebar
  interface ConversationGroup {
    label: string;
    items: Conversation[];
  }

  const groupConversationsByDate = (items: Conversation[]): ConversationGroup[] => {
    const now = new Date();
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const isSameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

    const today: Conversation[] = [];
    const yesterday: Conversation[] = [];
    const last7Days: Conversation[] = [];
    const older: Conversation[] = [];

    items.forEach(c => {
      const when = new Date(c.updatedAt || c.createdAt || 0);
      if (!c.updatedAt && !c.createdAt) {
        older.push(c);
        return;
      }
      const diffMs = now.getTime() - when.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (isSameDay(when, now)) {
        today.push(c);
      } else if (diffDays === 1) {
        yesterday.push(c);
      } else if (diffDays < 7) {
        last7Days.push(c);
      } else {
        older.push(c);
      }
    });

    const toGroup: ConversationGroup[] = [
      { label: 'Today', items: today },
      { label: 'Yesterday', items: yesterday },
      { label: 'Previous 7 days', items: last7Days },
      { label: 'Older', items: older },
    ];

    return toGroup.filter(g => g.items.length > 0);
  };

  const formatConversationTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return <CircularProgress />;
  }
  // After loading, if user is not present, render nothing while redirect effect runs
  if (!user) {
    return null;
  }

  return (
    <Box
      sx={{
        height: { xs: '100dvh', md: '100vh' },
        display: 'flex',
        flexDirection: 'row',
        background: (theme) => theme.palette.background.default,
      }}
    >
      {/* Sidebar (desktop) */}
      <Box sx={{ width: 300, background: (t) => t.palette.background.paper, borderRight: (t) => `1px solid ${t.palette.divider}`, display: { xs: 'none', md: 'flex' }, flexDirection: 'column' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
          <Typography variant="subtitle1" fontWeight="bold">History</Typography>
        </Box>
        <Box sx={{ px: 1.5, pb: 1, pt: 1 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search chats"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            variant="outlined"
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                background: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)'
              },
              '& .MuiOutlinedInput-input': {
                color: (t) => t.palette.text.primary,
                '::placeholder': { color: (t) => t.palette.text.secondary, opacity: 1 },
                caretColor: (t) => t.palette.primary.main,
              },
            }}
          />
        </Box>
        <Box sx={{ p: 1, pt: 0, overflow: 'auto', flex: 1 }}>
          {groupConversationsByDate(
            conversations.filter(c => (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()))
          ).map(group => (
            <Box key={group.label} sx={{ mb: 1.5 }}>
              <Typography variant="caption" sx={{ px: 1, py: 0.5, display: 'block', opacity: 0.7 }}>{group.label}</Typography>
              {group.items.map((c) => (
                <Paper
                  key={c._id}
                  onClick={() => setActiveConversationId(c._id)}
                  elevation={activeConversationId === c._id ? 3 : 0}
                  sx={{
                    px: 1.25,
                    py: 1,
                    mb: 1,
                    cursor: 'pointer',
                    border: (t) => `1px solid ${t.palette.divider}`,
                    background: (t) => activeConversationId === c._id ? t.palette.action.selected : t.palette.background.paper,
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'background-color 0.2s ease',
                    '&:hover': { background: (t) => t.palette.action.hover },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body1" noWrap fontWeight={activeConversationId === c._id ? 'bold' : 600}>
                      {c.title || 'New chat'}
                    </Typography>
                    <Typography variant="caption" sx={{ opacity: 0.7 }}>
                      {formatConversationTime(c.updatedAt || c.createdAt)}
                    </Typography>
                  </Box>
                  {activeConversationId === c._id && (
                    <Box sx={{ width: 6, height: 28, ml: 1, borderRadius: 3, background: (t) => t.palette.primary.main }} />
                  )}
                </Paper>
              ))}
            </Box>
          ))}
        </Box>
        <Box sx={{ p: 1, borderTop: '1px solid rgba(0,0,0,0.1)' }}>
          <Paper elevation={2} sx={{ p: 1 }}>
            <Box display="flex" gap={1}>
              <TextField size="small" fullWidth placeholder="New chat title" onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  const title = (e.target as HTMLInputElement).value.trim() || 'New chat';
                  const res = await axios.post('/api/chat/conversations', { title });
                  (e.target as HTMLInputElement).value = '';
                  setConversations((prev) => [res.data, ...prev]);
                  setActiveConversationId(res.data._id);
                }
              }} />
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* Sidebar (mobile drawer) */}
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: 300, background: (t) => t.palette.background.paper } }}
      >
        <Box sx={{ width: 300, display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ p: 2, borderBottom: (t) => `1px solid ${t.palette.divider}` }}>
            <Typography variant="subtitle1" fontWeight="bold">History</Typography>
          </Box>
          <Box sx={{ px: 1.5, pb: 1, pt: 1 }}>
            <TextField
              size="small"
              fullWidth
              placeholder="Search chats"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              variant="outlined"
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  background: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)'
                },
                '& .MuiOutlinedInput-input': {
                  color: (t) => t.palette.text.primary,
                  '::placeholder': { color: (t) => t.palette.text.secondary, opacity: 1 },
                  caretColor: (t) => t.palette.primary.main,
                },
              }}
            />
          </Box>
          <Box sx={{ p: 1, pt: 0, overflow: 'auto', flex: 1 }}>
            {groupConversationsByDate(
              conversations.filter(c => (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()))
            ).map(group => (
              <Box key={group.label} sx={{ mb: 1.5 }}>
                <Typography variant="caption" sx={{ px: 1, py: 0.5, display: 'block', opacity: 0.7 }}>{group.label}</Typography>
                {group.items.map((c) => (
                  <Paper key={c._id} onClick={() => { setActiveConversationId(c._id); setMobileOpen(false); }} elevation={activeConversationId === c._id ? 4 : 0} sx={{ p: 1.25, mb: 1, cursor: 'pointer', border: (t) => `1px solid ${t.palette.divider}`, background: (t) => activeConversationId === c._id ? (t.palette.action.selected) : t.palette.background.paper }}>
                    <Typography variant="body2" noWrap fontWeight={activeConversationId === c._id ? 'bold' : undefined}>{c.title || 'New chat'}</Typography>
                    <Typography variant="caption" sx={{ opacity: 0.6 }}>{new Date(c.updatedAt || c.createdAt || Date.now()).toLocaleString()}</Typography>
                  </Paper>
                ))}
              </Box>
            ))}
          </Box>
        </Box>
      </Drawer>

      {/* Main column */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper
        elevation={8}
        sx={{
          p: 2,
          borderRadius: 0,
          background: (t) => t.palette.background.paper,
          backdropFilter: 'blur(10px)',
          borderBottom: (t) => `1px solid ${t.palette.divider}`,
        }}
      >
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box display="flex" alignItems="center" gap={2}>
            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <IconButton onClick={() => setMobileOpen(true)} color="primary" size="small">
                <MenuIcon />
              </IconButton>
            </Box>
            <Avatar
              src="/ab-logo.png"
              sx={{
                width: 50,
                height: 50,
                bgcolor: 'transparent'
              }}
              imgProps={{
                style: { objectFit: 'contain' },
                onError: (e: any) => { e.currentTarget.src = '/logo192.png'; }
              }}
            />
            <Box>
              <Typography variant="h6" fontWeight="bold" color="primary">
                AB-CHATBOT
              </Typography>
              <Box display="flex" alignItems="center" gap={1}>
                {connected ? (
                  <Chip
                    icon={<Wifi />}
                    label="Connected"
                    color="success"
                    size="small"
                  />
                ) : (
                  <Chip
                    icon={<WifiOff />}
                    label="Disconnected"
                    color="error"
                    size="small"
                  />
                )}
              </Box>
            </Box>
          </Box>
          <Box display="flex" alignItems="center" gap={2}>
            <Box display="flex" alignItems="center" gap={1}>
              <Avatar src={user.avatar} sx={{ width: 32, height: 32 }} />
              <Typography variant="body2" fontWeight="medium">
                {user.username}
              </Typography>
            </Box>
            <Tooltip title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <IconButton onClick={toggleMode} color="primary" size="small">
                <Typography variant="caption">{mode === 'dark' ? 'Light' : 'Dark'}</Typography>
              </IconButton>
            </Tooltip>
            <Tooltip title="Logout">
              <IconButton onClick={handleLogout} color="primary">
                <Logout />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </Paper>

      {/* Messages */}
      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          p: { xs: 1, md: 2 },
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          // Prevent iOS overscroll gaps under the sticky input
          pb: { xs: 9, md: 2 },
        }}
      >
        <AnimatePresence>
          {messages.map((message, index) => (
            <motion.div
              key={message._id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <Box
                display="flex"
                justifyContent={message.type === 'user' ? 'flex-end' : 'flex-start'}
                mb={1}
              >
                <Box
                  display="flex"
                  alignItems="flex-end"
                  gap={1}
                  maxWidth={{ xs: '90%', sm: '80%', md: '70%' }}
                  flexDirection={message.type === 'user' ? 'row-reverse' : 'row'}
                >
                  <Avatar
                    src={message.sender.avatar}
                    onError={(e: any) => { e.currentTarget.src = '/logo192.png'; }}
                    sx={{ width: 32, height: 32 }}
                  >
                    {message.type === 'bot' ? <SmartToy /> : <Person />}
                  </Avatar>
                  <Paper
                    elevation={2}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      background: (t) => message.type === 'user' ? t.palette.primary.main : t.palette.background.paper,
                      color: (t) => message.type === 'user' ? t.palette.primary.contrastText : t.palette.text.primary,
                      backdropFilter: 'blur(10px)',
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <Box display="flex" alignItems="center" justifyContent="space-between" mb={0.5}>
                      <Typography variant="body2" fontWeight="bold">
                        {message.sender.username}
                      </Typography>
                      <Tooltip title={copiedMessageId === message._id ? 'Copied!' : 'Copy'}>
                        <IconButton
                          size="small"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(message.content);
                              setCopiedMessageId(message._id);
                              setTimeout(() => setCopiedMessageId(null), 1500);
                            } catch (err) {
                              console.error('Copy failed:', err);
                            }
                          }}
                          sx={{
                            color: (t) => message.type === 'user' ? t.palette.primary.contrastText : t.palette.text.secondary,
                          }}
                        >
                          <ContentCopy fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                    <Box sx={{
                      '& pre': { m: 0, mb: 1 },
                      '& code': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace' },
                    }}>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          code(codeProps) {
                            const { inline, className, children, ...rest } = codeProps as unknown as { inline?: boolean; className?: string; children?: React.ReactNode } & React.HTMLAttributes<HTMLElement>;
                            const match = /language-(\w+)/.exec(className || '');
                            if (!inline) {
                              return (
                                <SyntaxHighlighter
                                  style={(mode === 'dark' ? oneDark : oneLight) as any}
                                  language={match?.[1] || 'text'}
                                  PreTag="div"
                                  {...rest}
                                >
                                  {String(children || '').replace(/\n$/, '')}
                                </SyntaxHighlighter>
                              );
                            }
                            return (
                              <code className={className} {...rest}>
                                {children}
                              </code>
                            );
                          },
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{
                        opacity: 0.7,
                        fontSize: '0.75rem',
                        mt: 0.5,
                        display: 'block',
                      }}
                    >
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </Typography>
                  </Paper>
                </Box>
              </Box>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicators */}
        {isTyping && (
          <Fade in={isTyping}>
            <Box display="flex" justifyContent="flex-end" mb={1}>
              <Box display="flex" alignItems="flex-end" gap={1}>
                <Avatar sx={{ width: 32, height: 32 }}>
                  <Person />
                </Avatar>
                <Paper
                  elevation={2}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    background: 'linear-gradient(45deg, #6366f1, #8b5cf6)',
                    color: 'white',
                  }}
                >
                  <Typography variant="body2">Typing...</Typography>
                </Paper>
              </Box>
            </Box>
          </Fade>
        )}

        {isBotTyping && (
          <Fade in={isBotTyping}>
            <Box display="flex" justifyContent="flex-start" mb={1}>
              <Box display="flex" alignItems="flex-end" gap={1}>
                <Avatar sx={{ width: 32, height: 32 }}>
                  <SmartToy />
                </Avatar>
                <Paper
                  elevation={2}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    background: 'rgba(255, 255, 255, 0.95)',
                    backdropFilter: 'blur(10px)',
                  }}
                >
                  <Box display="flex" alignItems="center" gap={1}>
                    <CircularProgress size={16} />
                    <Typography variant="body2">AI is thinking...</Typography>
                  </Box>
                </Paper>
              </Box>
            </Box>
          </Fade>
        )}

        <div ref={messagesEndRef} />
      </Box>

      {/* Input */}
      <Paper
        elevation={8}
        sx={{
          p: { xs: 1, md: 2 },
          borderRadius: 0,
          background: (t) => t.palette.background.paper,
          backdropFilter: 'blur(10px)',
          borderTop: (t) => `1px solid ${t.palette.divider}`,
          position: { xs: 'sticky', md: 'static' },
          bottom: { xs: 0, md: 'auto' },
          zIndex: 2,
        }}
      >
        <Box display="flex" gap={1} alignItems="flex-end">
          <TextField
            fullWidth
            multiline
            maxRows={4}
            placeholder="Type your message..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isTyping || isBotTyping}
            variant="outlined"
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                background: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)',
                '& fieldset': {
                  borderColor: (t) => t.palette.divider,
                },
                '&:hover fieldset': {
                  borderColor: (t) => t.palette.text.secondary,
                },
                '&.Mui-focused fieldset': {
                  borderColor: (t) => t.palette.primary.main,
                },
              },
              '& .MuiOutlinedInput-input': {
                color: (t) => t.palette.text.primary,
                '::placeholder': { color: (t) => t.palette.text.secondary, opacity: 1 },
                caretColor: (t) => t.palette.primary.main,
              },
            }}
          />
          <IconButton
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isTyping || isBotTyping}
            sx={{
              background: 'linear-gradient(45deg, #6366f1, #8b5cf6)',
              color: 'white',
              '&:hover': {
                background: 'linear-gradient(45deg, #5b5bd6, #7c3aed)',
              },
              '&:disabled': {
                background: 'rgba(0,0,0,0.1)',
                color: 'rgba(0,0,0,0.3)',
              },
            }}
          >
            <Send />
          </IconButton>
        </Box>
      </Paper>
    </Box>
    </Box>
  );
};

export default Chat;
