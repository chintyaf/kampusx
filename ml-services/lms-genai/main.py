from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import the router that registers all endpoints
from app.routes import router as api_router

app = FastAPI(title="KampusX GenAI", version="0.1.0")

# Allow all origins for local development; tighten in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes under the /api prefix (already prefixed in router)
app.include_router(api_router)
