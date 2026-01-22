#!/bin/bash
set -e

echo "Starting CodeQuest Backend..."

# Navigate to backend directory
cd backend

# Run database migrations
echo "Running database migrations..."
npx prisma migrate deploy

# Start the server
echo "Starting server..."
node src/server.js
