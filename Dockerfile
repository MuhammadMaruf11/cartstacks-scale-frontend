# syntax=docker/dockerfile:1
# Production image for the Next.js storefront + admin (standalone server).
#
# BUILD-TIME vs RUNTIME configuration
#   NEXT_PUBLIC_*  -> inlined into the browser bundle at `next build`. They are
#                     build ARGs below; changing them later requires a rebuild.
#   NEXT_PRIVATE_BASE_URL, APP_ENV -> read by the Node server at request time;
#                     set them as container environment (no rebuild needed).
# No secret belongs in any NEXT_PUBLIC_* value — they are visible to every visitor.

FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public (browser-visible) values, baked into the client bundle.
# NEXT_PUBLIC_SITE_URL (the STOREFRONT's public https origin, e.g.
# https://shop.example.com — not the API's) is REQUIRED: the production build FAILS
# without it, or with a malformed / plain-http / API-origin value (see next.config.ts).
#   docker build --build-arg NEXT_PUBLIC_SITE_URL=https://shop.example.com \
#                --build-arg NEXT_PUBLIC_BASE_URL=https://api.example.com \
#                --build-arg IMAGE_REMOTE_HOSTS=res.cloudinary.com,i.ytimg.com,images.unsplash.com .
# ALLOW_MISSING_SITE_URL=true is the explicit opt-out for a staging/preview image
# that must NOT be indexed (it ships no canonical URLs and an EMPTY sitemap).
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_APP_ENV
# next/image remote hosts (BUILD-TIME, baked into the server — see next.config.ts).
# The production build FAILS unless one of these is provided, e.g.
#   docker build --build-arg IMAGE_REMOTE_HOSTS=res.cloudinary.com,i.ytimg.com,images.unsplash.com .
# IMAGE_ALLOW_ANY_HOST=true keeps the old, INSECURE open image proxy on purpose.
ARG IMAGE_REMOTE_HOSTS
ARG IMAGE_ALLOW_ANY_HOST
ARG ALLOW_MISSING_SITE_URL
ENV IMAGE_REMOTE_HOSTS=$IMAGE_REMOTE_HOSTS \
    IMAGE_ALLOW_ANY_HOST=$IMAGE_ALLOW_ANY_HOST \
    ALLOW_MISSING_SITE_URL=$ALLOW_MISSING_SITE_URL
ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_APP_ENV=$NEXT_PUBLIC_APP_ENV

# NOTE: the API is not reachable while the image builds, so any page that is
# statically prerendered at build time sees no backend data. Pages that use
# `revalidate`/ISR refresh themselves on the first request after start (see
# docs/DOCKER.md, "Known limitations").
RUN npm run build

FROM node:22-alpine AS runner
RUN apk add --no-cache libc6-compat
WORKDIR /app
# Keep the exact same build-time image-host decision available to the standalone
# server config. This is not a NEXT_PUBLIC value and contains hostnames only.
ARG IMAGE_REMOTE_HOSTS
ARG IMAGE_ALLOW_ANY_HOST
ENV IMAGE_REMOTE_HOSTS=$IMAGE_REMOTE_HOSTS \
    IMAGE_ALLOW_ANY_HOST=$IMAGE_ALLOW_ANY_HOST
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone output = traced server + only the node_modules it needs.
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# Next needs a writable cache dir for ISR/image optimisation.
RUN mkdir -p /app/.next/cache && chown -R node:node /app/.next
USER node

EXPOSE 3000
CMD ["node", "server.js"]
