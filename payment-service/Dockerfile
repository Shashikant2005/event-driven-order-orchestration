FROM node:18-alpine

# 1️⃣ Root workspace
WORKDIR /app

# 2️⃣ Copy shared module (with its own node_modules)
COPY shared ./shared

# 3️⃣ Copy payment-service
COPY payment-service ./payment-service

# 4️⃣ Move into payment-service
WORKDIR /app/payment-service

# 5️⃣ Install ONLY payment-service deps
RUN npm install --omit=dev

# 6️⃣ Start payment-service
CMD ["node", "index.js"]


# create docler image via = > docker build -t payment-service -f payment-service/Dockerfile .  => run in root or event-driven-order-platform> folder

# docker run -d \
#   --name payment-service \
#   --network order-network \
#   -e MONGO_URI=mongodb://mongo:27017/payment-service-db \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   -e REDIS_URL=redis://redis:6379 \
#   payment-service