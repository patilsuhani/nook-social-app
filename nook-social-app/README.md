# Nook – Social Sharing Platform

A React + Express + MongoDB mini social application for the 3W Full Stack Internship assignment.

## Requirements
- Node.js 18+
- MongoDB running locally or a MongoDB Atlas connection string

## 1. Backend setup
```bash
cd server
npm install
cp .env.example .env
# Set MONGO_URI and JWT_SECRET in .env
npm run dev
```
Backend: http://localhost:5000

## 2. Frontend setup
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Frontend: http://localhost:5173

## Implemented
- Signup and login with hashed passwords and JWT authentication
- Create text-only, image-only, or text + image posts
- Public paginated feed
- Like/unlike posts
- Add comments; usernames are saved with comments
- Likes and comments embedded in each Post document
- Exactly two MongoDB collections: User and Post
- Responsive CSS interface

## Image uploads
Images are uploaded to `server/uploads`. This is suitable for local development/demo. For deployment, configure persistent object storage or a persistent disk; do not rely on ephemeral hosting storage.

## Important
Never commit `.env`. The `.gitignore` excludes it. Change the JWT secret before deployment.
