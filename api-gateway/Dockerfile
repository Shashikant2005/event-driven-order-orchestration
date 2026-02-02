FROM node:18-alpine

WORKDIR /app

# Copy everything from current folder
COPY api-gateway ./api-gateway

WORKDIR /app/api-gateway

RUN npm install --omit=dev

EXPOSE 3000

CMD ["node", "index.js"]


#To build API-Gateway image => docker build -t  api-gateway -f  api-gateway/Dockerfile .

# TO run this container

# docker run -d \
#   --name api-gateway \
#   --network order-network \
#   -p 3000:3000 \
#   -e ORDER_SERVICE_URL=http://order-service:3001 \
#   -e PORT=3000 \
#   api-gateway
