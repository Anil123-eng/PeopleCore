from pydantic_settings import BaseSettings
from typing import Optional
from functools import lru_cache
from pydantic import model_validator

WEAK_SECRET_PATTERNS = [
    'change-in-production',
    'dev-secret',
    'dev-refresh',
    'test-secret',
    'test-refresh',
    'your-super-secret',
    'default-secret',
    'placeholder',
    'example',
]


def _is_weak_secret(value: Optional[str]) -> bool:
    if not value:
        return True
    lower = value.lower()
    return any(pattern in lower for pattern in WEAK_SECRET_PATTERNS)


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
    environment: str = "development"
    
    class Config:
        env_file = ".env"
        env_prefix = "ANALYTICS_"
        case_sensitive = False
    
    @model_validator(mode='after')
    def validate_production_secrets(self) -> "Settings":
        if self.environment == 'production':
            if not self.jwt_secret or len(self.jwt_secret) < 64:
                raise ValueError('ANALYTICS_JWT_SECRET must be at least 64 characters in production')
            if _is_weak_secret(self.jwt_secret):
                raise ValueError('ANALYTICS_JWT_SECRET must not be a default/weak secret in production')
        return self


@lru_cache()
def get_settings() -> Settings:
    return Settings()
