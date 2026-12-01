from pydantic_settings import BaseSettings
from typing import Optional
from functools import lru_cache

class Settings(BaseSettings):
    app_name: str = "PeopleCore Analytics"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8002
    
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/peoplecore"
    database_pool_size: int = 10
    database_max_overflow: int = 20
    
    redis_url: str = "redis://localhost:6379/2"
    
    jwt_secret: str = "your-super-secret-jwt-key-change-in-production"
    jwt_algorithm: str = "HS256"
    
    backend_api_url: str = "http://localhost:3001/api"
    
    log_level: str = "INFO"
    
    class Config:
        env_file = ".env"
        env_prefix = "ANALYTICS_"
        case_sensitive = False

@lru_cache()
def get_settings() -> Settings:
    return Settings()