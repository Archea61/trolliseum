FROM node:20-bullseye-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY prisma ./prisma
COPY prisma/migrations ./prisma/migrations
COPY scripts ./scripts
RUN sed -i 's/\r$//' scripts/migrate-start.sh
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --retries=5 CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Apply versioned migrations, seed demo data, then start.
CMD sh -c "sh scripts/migrate-start.sh && npx tsx src/seed.ts && node dist/index.js"
