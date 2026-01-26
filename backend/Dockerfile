# Build stage
FROM --platform=$BUILDPLATFORM ubuntu:22.04 AS build
ARG TARGETPLATFORM
ARG BUILDPLATFORM

# Use Aliyun mirror for better reliability in China
RUN sed -i 's|http://ports.ubuntu.com/ubuntu-ports|http://mirrors.aliyun.com/ubuntu-ports|g' /etc/apt/sources.list && \
    sed -i 's|http://archive.ubuntu.com/ubuntu|http://mirrors.aliyun.com/ubuntu|g' /etc/apt/sources.list || true

# Install build dependencies
# Fix broken dependencies first, then install packages with retry mechanism
RUN apt-get update && \
    apt-get install -y --fix-broken || true && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --fix-missing \
        xz-utils \
        patch \
        libcrypt-dev \
        libgmp-dev \
        build-essential \
        libmicrohttpd-dev \
        libjansson-dev \
        uuid-dev \
        make || \
    (sleep 15 && apt-get update && \
     apt-get install -y --fix-broken || true && \
     DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --fix-missing \
        xz-utils \
        patch \
        libcrypt-dev \
        libgmp-dev \
        build-essential \
        libmicrohttpd-dev \
        libjansson-dev \
        uuid-dev \
        make) && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /src

# Copy source files
COPY src/ ./src/
COPY Makefile .

# Build the application
RUN make clean && make

# Runtime stage
FROM --platform=$TARGETPLATFORM ubuntu:22.04 AS runtime

# Use Aliyun mirror for better reliability in China
RUN sed -i 's|http://ports.ubuntu.com/ubuntu-ports|http://mirrors.aliyun.com/ubuntu-ports|g' /etc/apt/sources.list && \
    sed -i 's|http://archive.ubuntu.com/ubuntu|http://mirrors.aliyun.com/ubuntu|g' /etc/apt/sources.list || true

# Install runtime dependencies
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --fix-missing \
        libmicrohttpd12 \
        libjansson4 \
        uuid-runtime || \
    (sleep 10 && apt-get update && \
     DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --fix-missing \
        libmicrohttpd12 \
        libjansson4 \
        uuid-runtime) && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy binary from build stage
COPY --from=build /src/tetris_server .

EXPOSE 5000

CMD ["./tetris_server"]
