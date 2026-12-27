FROM node:22-slim
WORKDIR /okuyucu
ENV NODE_LLAMA_CPP_SKIP_DOWNLOAD=true
COPY package.json package-lock.json ./
RUN npm ci --omit=optional && mkdir /model && chown node:node /model
COPY okuyucu.mjs ./
USER node
VOLUME /model
CMD ["node", "okuyucu.mjs"]
