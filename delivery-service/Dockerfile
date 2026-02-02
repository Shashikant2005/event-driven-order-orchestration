# 1️⃣ Use lightweight Node.js image
FROM node:18-alpine

# 2️⃣ Create a root workspace inside container
#    All services + shared live under /app
WORKDIR /app

COPY shared ./shared

# 4️⃣ Copy delivery-service source code
COPY delivery-service ./delivery-service

# 5️⃣ Move into delivery-service directory
WORKDIR /app/delivery-service

# 6️⃣ Install ONLY delivery-service dependencies
RUN npm install --omit=dev

# 7️⃣ Start delivery-service
CMD ["node", "index.js"]


#To build delivery-service image => docker build  -t delivery-service -f delivery-service/Dockerfile .

# TO run this container

# docker run -d \
#   --name delivery-service \
#   --network order-network \
#   -e MONGO_URI=mongodb://mongo:27017/delivery-service-db \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   delivery-service

