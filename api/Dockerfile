# One file for three images: `service` has the API and the worker, `office` and `ocr` are the
# sandboxes that open files with LibreOffice and Tesseract.
FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/ . ./cmd/worker ./cmd/sandbox
# A new volume takes the owner of this directory.
RUN mkdir /work && chown 65532:65532 /work

FROM ubuntu:24.04 AS sandbox
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=65532:65532 /work /work
ENV SANDBOX_SOCKET=/work/sandbox.sock SANDBOX_KILL_ALL=true
USER 65532:65532
ENTRYPOINT ["tini", "--", "/sandbox"]

FROM sandbox AS office
USER root
# Noto has the Indian scripts. Carlito and Caladea are as wide as Calibri and Cambria, and
# Liberation as Arial and Times New Roman, so lines break in the same places.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-draw \
      fonts-noto-core fonts-crosextra-carlito fonts-crosextra-caladea fonts-liberation \
    && rm -rf /var/lib/apt/lists/* && fc-cache -f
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
