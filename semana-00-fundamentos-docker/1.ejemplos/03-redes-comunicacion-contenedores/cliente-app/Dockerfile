FROM python:3.12-alpine@sha256:3ed2b2d6f92e4b4fce1ae0ea0e6759f05799626387ec288962e947565ab7d3dc

RUN addgroup -g 10001 -S appgroup && \
    adduser -u 10001 -S appuser -G appgroup

WORKDIR /app
COPY --chown=appuser:appgroup app.py .

ENV PORT=8081
ENV BACKEND_HOST="greca-central"
ENV BACKEND_PORT=8080
ENV NOMBRE_CLIENTE="carrito-san-antonio"

USER appuser
EXPOSE 8081

CMD ["python", "app.py"]
