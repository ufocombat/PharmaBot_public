# app/main.py
import logging
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_router
from app.core.config import settings
# from app.middleware import CamelCaseMiddleware

# Configure logging at application startup
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),  # Output to stdout for PM2
        logging.StreamHandler(sys.stderr)   # Also output to stderr
    ],
    force=True  # Override any existing configuration
)

# Set root logger level
logging.getLogger().setLevel(logging.INFO)

# Ensure our application loggers are set correctly
logging.getLogger('app').setLevel(logging.INFO)
logging.getLogger('uvicorn').setLevel(logging.INFO)

logger = logging.getLogger(__name__)
logger.info("=" * 80)
logger.info("🚀 PharmaBot Backend Starting Up")
logger.info("=" * 80)

app = FastAPI(
    title="PharmaBot API",
    version="1.0.0",
    description="AI-powered pharmaceutical assistant API",
    # Use alias for serialization (snake_case -> camelCase)
    openapi_schema=None
)

# Configure response model to use alias by default
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse as _JSONResponse

class JSONResponse(_JSONResponse):
    def render(self, content) -> bytes:
        return super().render(
            jsonable_encoder(content, by_alias=True)
        )

app.router.default_response_class = JSONResponse

# CamelCase conversion middleware (must be before CORS)
# TEMPORARILY DISABLED - causing Content-Length mismatch errors
# app.add_middleware(CamelCaseMiddleware)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API router
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "PharmaBot API",
        "version": "1.0.0",
        "docs": "/docs"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3510)
