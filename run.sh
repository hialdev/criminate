#!/bin/bash

# Activate virtual environment if exists
if [ -d "venv" ]; then
    source venv/bin/activate
fi

# Run the FastAPI application
uvicorn app:app --host 127.0.0.1 --port 8888 --reload
