FROM node:24-alpine AS ui
WORKDIR /ui
COPY web/package*.json ./
RUN npm ci --no-fund --no-audit
COPY web/ ./
RUN npm run build

FROM golang:1.26-alpine AS server
WORKDIR /src
COPY go.mod go.sum ./
# Retry transient DNS and network failures before failing the build.
RUN for attempt in 1 2 3; do \
      go mod download && exit 0; \
      if [ "$attempt" -lt 3 ]; then sleep "$((attempt * 5))"; fi; \
    done; exit 1
COPY cmd ./cmd
COPY internal ./internal
RUN go test ./... && CGO_ENABLED=0 go build -trimpath -o /printly ./cmd/server

FROM alpine:3.23
WORKDIR /app
COPY --from=ui /ui/dist ./web/dist
COPY --from=server /printly .
USER 10001
ENV ADDR=:8080
EXPOSE 8080
ENTRYPOINT ["./printly"]
