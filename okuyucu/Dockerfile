FROM node:22-slim
WORKDIR /okuyucu
# Bellek ayarı: okumalar arasında boşalan bellek sisteme geri verilir, kullanım birikmez.
ENV NODE_LLAMA_CPP_SKIP_DOWNLOAD=true MALLOC_ARENA_MAX=1 MALLOC_TRIM_THRESHOLD_=100000
COPY package.json package-lock.json ./
RUN npm ci --omit=optional && mkdir /model && chown node:node /model
COPY okuyucu.mjs ./
USER node
VOLUME /model
CMD ["node", "okuyucu.mjs"]
