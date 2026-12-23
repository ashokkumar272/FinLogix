import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env', override=True)

DEFAULT_SQLITE_URI = 'sqlite:///finlogix_dev.db'


def _normalize_db_url(url):
    if url and url.startswith('postgres://'):
        return url.replace('postgres://', 'postgresql://', 1)
    return url


class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'your-secret-key-change-in-production')
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(os.getenv('DATABASE_URL'))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'jwt-secret-change-in-production')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=1)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=30)

    # Gemini AI API Configuration (Interactions API)
    GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
    GEMINI_API_URL = os.getenv(
        'GEMINI_API_URL',
        'https://generativelanguage.googleapis.com/v1beta/interactions'
    )
    GEMINI_MODEL = os.getenv('GEMINI_MODEL', 'gemini-4-hydrogen')
    GEMINI_FALLBACK_MODELS = [
        m.strip()
        for m in os.getenv('GEMINI_FALLBACK_MODELS', 'gemini-4-helium').split(',')
        if m.strip()
    ]


class DevelopmentConfig(Config):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(
        os.getenv('DEV_DATABASE_URL')
        or os.getenv('DATABASE_URL')
        or DEFAULT_SQLITE_URI
    )


class ProductionConfig(Config):
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(
        os.getenv('PROD_DATABASE_URL') or os.getenv('DATABASE_URL')
    )


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'


config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig
}
