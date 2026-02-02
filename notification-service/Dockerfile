
FROM node:18-alpine

WORKDIR /app

COPY shared ./shared

# 4️⃣ Copy notification-service source code
COPY notification-service ./notification-service

# 5️⃣ Move into notification-service directory
WORKDIR /app/notification-service

RUN npm install --omit=dev

# 7️⃣ Start notification-service
CMD ["node", "index.js"]

# create docler image via = > docker build -t notification-service -f notification-service/Dockerfile .  => run in root or event-driven-order-platform> folder

# run  container 

# docker run -d \
#   --name notification-service \
#   --network order-network \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   notification-service
