# 🤖 AB-CHATBOT (MERN)

A modern, professional chatbot built with the MERN stack featuring real-time messaging, AI integration, markdown/code rendering, and a polished, responsive UI.

## ✨ Features

- 🔐 **Auth**: Login/Register with JWT; stays logged in on refresh
- 💬 **Realtime**: Socket.io messaging; room per conversation
- 🤖 **AI**: Responses via OpenAI/Gemini (or graceful fallback)
- 🧠 **Markdown/Code**: `react-markdown` + Prism highlighting
- 🎨 **Theme**: Dark/Light toggle with persistence
- 🗂️ **History**: Sidebar grouped by Today/Yesterday/7 days/Older
- 🔎 **Search**: Filter conversation list by title
- 📋 **Copy**: One-click copy for any message
- 📱 **Responsive**: Mobile drawer, sticky input, 100dvh fixes

## 🚀 Quick Start (Local Dev)

### Prerequisites
- Node.js (v16+)
- MongoDB (local or cloud)
- npm or yarn

### Installation

1. **Clone and install dependencies:**
```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

2. **Environment Setup (Backend .env):**
```bash
# Copy environment file
cp env.example .env

# Edit .env with your values
MONGODB_URI=mongodb://localhost:27017/chatbot
JWT_SECRET=your-super-secret-jwt-key
PORT=5000
# Optional keys for better AI answers
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
# For CORS in dev/prod
FRONTEND_ORIGIN=http://localhost:3001
```

3. **Start the application:**
```bash
# Start both backend and frontend
npm run dev

# Or start separately:
# Backend: npm run server
# Frontend: npm run client (runs on http://localhost:3001)
```

4. **Open your browser:**
- Frontend: http://localhost:3001
- Backend API: http://localhost:5000

## 🏗️ Project Structure

```
chatbot/
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Message.js
│   │   └── Conversation.js
│   ├── routes/
│   │   ├── auth.js
│   │   └── chat.js
│   ├── middleware/
│   │   └── auth.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Login.tsx
│   │   │   ├── Register.tsx
│   │   │   └── Chat.tsx
│   │   ├── contexts/
│   │   │   ├── AuthContext.tsx
│   │   │   └── SocketContext.tsx
│   │   ├── App.tsx
│   │   └── App.css
│   └── package.json
├── package.json
└── README.md
```

## 🛠️ Technologies Used

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **Socket.io** - Real-time communication
- **JWT** - Authentication
- **bcryptjs** - Password hashing

### Frontend
- **React** - UI library
- **TypeScript** - Type safety
- **Material-UI** - Component library
- **Framer Motion** - Animations
- **Socket.io Client** - Real-time communication
- **Axios** - HTTP client

## 🎯 Key Details

### AI Chatbot
- Uses OpenAI or Gemini if keys provided, else a helpful fallback
- AI responses are persisted to the active conversation for history

### Real-time Messaging
- Instant delivery via socket.io; each conversation -> its own room
- Message history persisted in MongoDB (roomId general or convo:<id>)

### UI/UX
- MUI theming; polished “professional” palette
- Dark/Light toggle (persisted)
- Mobile-friendly (drawer, sticky input, 100dvh)
- Markdown/code rendering; copy-to-clipboard on messages

## 🔧 API Endpoints (summary)

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - User logout

### Chat
- `GET /api/chat/conversations` - List conversations for user
- `POST /api/chat/conversations` - Create conversation
- `GET /api/chat/messages/:roomOrConversationId` - Get messages
- `POST /api/chat/send` - Send message
- `GET /api/chat/users/online` - Get online users
- `GET /api/chat/search` - Search messages

## 🚀 Deploy to Render

### Backend (Web Service)
1. Repo: select this repository
2. Build & Start
   - Build command: `npm install`
   - Start command: `node backend/server.js`
3. Environment
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `OPENAI_API_KEY` or `GEMINI_API_KEY` (optional)
   - `FRONTEND_ORIGIN=https://<your-frontend>.onrender.com`

### Frontend (Static Site)
1. Root Directory: `frontend`
2. Build command: `npm install && npm run build`
3. Publish directory: `build`
4. Environment
   - `REACT_APP_API_URL=https://<your-backend>.onrender.com`
   - `REACT_APP_SOCKET_URL=https://<your-backend>.onrender.com` (optional)

Notes
- Local dev uses proxy to `http://localhost:5000` and runs on `http://localhost:3001`.
- On Render, set the two REACT_APP_* vars so the frontend calls the deployed backend.

## 📱 Highlights
- Login/Register with theme-aware UI
- Chat with grouped history and search
- Markdown/code responses with syntax highlighting
- Copy buttons and mobile-friendly UX

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

If you encounter any issues:
1. Check the console for errors
2. Ensure MongoDB is running
3. Verify environment variables
4. Check network connectivity

## 🔒 .gitignore

Recommended entries (already applied where relevant):

```
node_modules/
frontend/node_modules/
.env
frontend/.env
build/
frontend/build/
dist/
.DS_Store
```

---

**Built with ❤️ using MERN Stack**





