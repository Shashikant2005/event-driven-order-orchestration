FROM node:18-alpine

# 1️⃣ Root workspace
WORKDIR /app

# 2️⃣ Copy shared module (with its own node_modules)
COPY shared ./shared

# 3️⃣ Copy saga-orchestrator service
COPY saga-orchestrator ./saga-orchestrator

# 4️⃣ Move into saga-orchestrator directory
WORKDIR /app/saga-orchestrator

# 5️⃣ Install ONLY saga-orchestrator deps
RUN npm install --omit=dev

# 6️⃣ Start saga orchestrator
CMD ["node", "index.js"]


# create docler image via = > docker build -t saga-orchestrator -f saga-orchestrator/Dockerfile .  => run in root or event-driven-order-platform> folder

# run saga container image

# docker run -d \
#   --name saga-orchestrator \
#   --network order-network \
#   -e RABBITMQ_URL=amqp://rabbitmq:5672 \
#   -e REDIS_HOST=redis \
#   -e REDIS_PORT=6379 \
#   saga-orchestrator


