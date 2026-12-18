FROM node:24-alpine AS ui
WORKDIR /ui
COPY web/package*.json ./
RUN npm ci --no-fund --no-audit
COPY web/ ./
RUN npm run build

FROM golang:1.26-alpine AS server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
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
