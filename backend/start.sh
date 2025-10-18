#!/bin/bash
cd "/Users/ufo/save/Python.tmp/PharmaBot/backend"
exec ./venv/bin/python3 -m uvicorn app.main:app --host 0.0.0.0 --port 3510
