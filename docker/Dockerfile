FROM docker.io/library/debian:trixie-slim AS lens
ENV BLOOD_CC=clang-19 PATH=/root/.blood/bin:/usr/local/bin:/usr/bin:/bin
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git clang-19 lld-19 musl-dev && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://github.com/anomalyco/blood/raw/v0.0.22/tools/install/install.sh -o /install.sh && sh /install.sh --version 0.0.22
COPY renderer /renderer
RUN cd /renderer && blood pkg fetch && blood build --target "$(uname -m)-unknown-linux-musl" --opt 3 -o /lens

FROM docker.io/library/eclipse-temurin:25-jdk AS java

FROM docker.io/library/node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg socat && rm -rf /var/lib/apt/lists/*
COPY --from=java /opt/java/openjdk /opt/java
COPY --from=lens /lens /usr/local/bin/lens
ENV HOME=/tmp LENS=/usr/local/bin/lens PATH=/opt/java/bin:$PATH
COPY docker/run.sh docker/way-out.sh docker/window.js docker/tunnel.js /
