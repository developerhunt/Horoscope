FROM node:22-bookworm-slim AS ui
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend backend
COPY knowledge knowledge
COPY --from=ui /app/dist dist
ENV PORT=8080
CMD ["sh", "-c", "exec python -m uvicorn backend.web:app --host 0.0.0.0 --port \"$PORT\""]
