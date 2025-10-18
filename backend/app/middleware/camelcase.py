# app/middleware/camelcase.py
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response, StreamingResponse
import json
import re


def snake_to_camel(snake_str: str) -> str:
    """Convert snake_case string to camelCase"""
    components = snake_str.split('_')
    return components[0] + ''.join(x.title() for x in components[1:])


def convert_keys(obj):
    """Recursively convert dictionary keys from snake_case to camelCase"""
    if isinstance(obj, dict):
        return {snake_to_camel(k): convert_keys(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [convert_keys(item) for item in obj]
    else:
        return obj


class CamelCaseMiddleware(BaseHTTPMiddleware):
    """Middleware to convert JSON response keys from snake_case to camelCase"""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)

        # Only process JSON responses
        content_type = response.headers.get("content-type", "")
        if not content_type.startswith("application/json"):
            return response

        # Skip health check and other non-API endpoints
        if not request.url.path.startswith("/api/"):
            return response

        # Read response body
        body = b""
        async for chunk in response.body_iterator:
            body += chunk

        try:
            # Parse JSON
            data = json.loads(body.decode())

            # Convert keys to camelCase
            converted_data = convert_keys(data)

            # Create new response with converted data
            new_body = json.dumps(converted_data).encode()

            # Create new headers without Content-Length (will be set automatically)
            new_headers = dict(response.headers)
            new_headers.pop("content-length", None)

            return Response(
                content=new_body,
                status_code=response.status_code,
                headers=new_headers,
                media_type="application/json"
            )
        except (json.JSONDecodeError, UnicodeDecodeError):
            # If not valid JSON, return original response
            return Response(
                content=body,
                status_code=response.status_code,
                headers=dict(response.headers)
            )
