# syntax=docker/dockerfile:1

FROM node:22

ENV FORCE_COLOR=0

COPY . /opt/

# build the Vite app
WORKDIR /opt/
RUN npm ci
RUN npm run build

# Fully offline SPA: no runtime env substitution needed, serve dist with vite preview.
CMD ["npm", "run", "start"]
