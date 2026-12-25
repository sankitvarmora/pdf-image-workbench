# One file for four images: `service` has the API and the worker, `office` and `ocr` are the
# sandboxes that open files with LibreOffice, Chromium and Tesseract. `direct` does the work of
# `service` and `office` in one container, for Vercel (see /vercel.json).
FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/ . ./cmd/worker ./cmd/sandbox ./cmd/direct
# A new volume takes the owner of this directory.
RUN mkdir /work && chown 65532:65532 /work

FROM ubuntu:24.04 AS sandbox
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=65532:65532 /work /work
ENV SANDBOX_SOCKET=/work/sandbox.sock SANDBOX_KILL_ALL=true
USER 65532:65532
ENTRYPOINT ["tini", "--", "/sandbox"]

# Chromium without a window (BSD-3-Clause), from Google. Ubuntu has it only as a snap.
FROM ubuntu:24.04 AS chromium
ADD --checksum=sha256:698e182d4e1144476a76e1453057a7cd8b4a5532270ff8813942df620b02a802 \
  https://storage.googleapis.com/chrome-for-testing-public/159.0.8154.112/linux64/chrome-headless-shell-linux64.zip /chromium.zip
RUN apt-get update && apt-get install -y --no-install-recommends unzip && unzip -q /chromium.zip -d /opt

FROM sandbox AS office
USER root
# Noto has the Indian scripts. Carlito and Caladea are as wide as Calibri and Cambria, and
# Liberation as Arial and Times New Roman, so lines break in the same places.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-draw \
      fonts-noto-core fonts-crosextra-carlito fonts-crosextra-caladea fonts-liberation \
      libnss3 libasound2t64 libgbm1 libglib2.0-0t64 libexpat1 libxkbcommon0 libdbus-1-3 \
      libatk1.0-0t64 libatk-bridge2.0-0t64 libatspi2.0-0t64 \
      libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
    && rm -rf /var/lib/apt/lists/* && fc-cache -f
COPY --from=chromium /opt/chrome-headless-shell-linux64 /opt/chromium
RUN ln -s /opt/chromium/chrome-headless-shell /usr/local/bin/chrome-headless-shell && chrome-headless-shell --version
COPY --from=build /out/sandbox /sandbox
USER 65532:65532

FROM sandbox AS ocr
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
      tesseract-ocr tesseract-ocr-eng tesseract-ocr-hin poppler-utils qpdf \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/sandbox /sandbox
USER 65532:65532

FROM gcr.io/distroless/static-debian12:nonroot AS service
COPY --from=build /out/api /out/worker /
COPY --from=build --chown=65532:65532 /work /work
EXPOSE 8080
CMD ["/api"]

# The last one, because Vercel builds that.
FROM office AS direct
COPY --from=build /out/direct /direct
ENV PORT=8080 WORK_DIR=/tmp
EXPOSE 8080
ENTRYPOINT ["tini", "--", "/direct"]
