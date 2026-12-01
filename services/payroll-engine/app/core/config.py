from pydantic_settings import BaseSettings
from typing import Optional
from functools import lru_cache

class Settings(BaseSettings):
    app_name: str = "PeopleCore Payroll Engine"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8001
    
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/peoplecore"
    database_pool_size: int = 10
    database_max_overflow: int = 20
    
    redis_url: str = "redis://localhost:6379/1"
    
    jwt_secret: str = "your-super-secret-jwt-key-change-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 15
    
    backend_api_url: str = "http://localhost:3001/api"
    
    payroll_precision: int = 2
    rounding_mode: str = "ROUND_HALF_UP"
    
    log_level: str = "INFO"
    
    class Config:
        env_file = ".env"
        env_prefix = "PAYROLL_"
        case_sensitive = False

@lru_cache()
def get_settings() -> Settings:
    return Settings()