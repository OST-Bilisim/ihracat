FROM node:22-alpine
WORKDIR /uygulama
COPY sunucu.mjs index.html giris.html yonetim.html tanitim.html onizleme.png pazar.dat pazar.json ./
COPY firma-verisi ./firma-verisi
RUN mkdir /veri && chown node:node /veri
USER node
VOLUME /veri
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/saglik || exit 1
CMD ["node", "sunucu.mjs"]
