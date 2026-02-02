FROM node:18-alpine

# 1️⃣ Root workspace
WORKDIR /app

# 2️⃣ Copy shared module (with its own node_modules)
COPY shared ./shared

# 3️⃣ Copy order-service
COPY order-service ./order-service

# 4️⃣ Move into order-service
WORKDIR /app/order-service

# 5️⃣ Install ONLY order-service deps
RUN npm install --omit=dev

# 6️⃣ Start order-service
CMD ["node", "index.js"]

#To build Order-Service image => docker build -t order-service -f order-service/Dockerfile .

#To run this order-service container 

# docker run -d \
#   --name order-service \
#   --network order-network \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   -e MONGO_URI=mongodb://mongo:27017/order-db \
#   order-service