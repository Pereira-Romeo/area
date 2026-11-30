FROM python:3.12-slim
WORKDIR /app
COPY fastapi/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY fastapi/ ./
COPY shared/ ../shared/
USER nobody
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
