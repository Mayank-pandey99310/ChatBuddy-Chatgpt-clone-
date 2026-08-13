# ChatBuddy ChatGPT Clone

A full-stack chat application inspired by ChatGPT with:

- React + Vite frontend
- Express + Node.js backend
- MongoDB persistence
- JWT cookie-based authentication
- Socket.IO real-time AI chat
- Gemini AI integration
- Pinecone vector memory support

## Project structure

- `frontend/` - React client application
- `backend/` - Express server and AI/chat logic

## Features

- User signup/login
- Create and manage multiple chat conversations
- Real-time AI messages
- Chat titles generated from first user prompt
- ChatBuddy branding

## Run locally

### Backend

```bash
cd backend
npm install
node server.js
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Notes

Make sure your backend `.env` includes the required values for:

- `JWT_SECRET`
- `DB_URL`
- `PINECONE_API_KEY`
- any Gemini-related configuration used by the app

## License

This project is for educational/demo purposes.
