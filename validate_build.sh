#!/bin/bash
set -e
echo "Starting build validation..."

cd backend
echo "Installing dependencies..."
npm install

echo "Generating Prisma Client..."
# Mock DATABASE_URL if needed for generation, though schema doesn't strictly need valid DB for generate unless using introspection
export DATABASE_URL="postgresql://mock:mock@localhost:5432/mock" 
npx prisma generate

echo "Building NestJS app..."
npm run build

echo "Build successful!"
