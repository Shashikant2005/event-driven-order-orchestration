# 1️⃣ Use lightweight Node.js base image
FROM node:18-alpine

# 2️⃣ Create root workspace
WORKDIR /app

# 3️⃣ Copy shared utilities (RabbitMQ, events, redis if used)
#    Shared already contains its own node_modules
COPY shared ./shared

# 4️⃣ Copy vendor-service source code
COPY vendor-service ./vendor-service

WORKDIR /app/vendor-service

# 6️⃣ Install ONLY vendor-service dependencies

RUN npm install --omit=dev

# 7️⃣ Start vendor-service
CMD ["node", "index.js"]

# create docker image via = > docker build -t vendor-service -f vendor-service/Dockerfile .  => run in root or event-driven-order-platform> folder

# run  container 

# docker run -d \
#   --name vendor-service \
#   --network order-network \
#   -e MONGO_URI=mongodb://mongo:27017/vendor-service-db \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   vendor-service
