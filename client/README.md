# GhostVault AI - Client

React + Vite frontend for GhostVault AI.

## Tech Stack

- **React 19** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS v4** - Styling with modern theme

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```

3. **Open your browser:**
   The app will be available at `http://localhost:5173`

## Features

- **Ingest Information**: Share personal information with automatic PII detection and tokenization
- **Chat Interface**: Ask questions about your stored memories
- **Real-time Responses**: See answers and reflection summaries
- **Modern UI**: Clean, responsive design with Tailwind CSS

## API Connection

The client connects to the backend API running on `http://localhost:3000`. Make sure your backend server is running before using the client.

## Build for Production

```bash
npm run build
```

The built files will be in the `dist` folder.
