from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "AnnaSetu API"
    app_version: str = "1.0.0"
    environment: str = "development"

    supabase_url: str = ""
    supabase_service_role_KEY: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_issuer: str = ""
    supabase_jwt_secret: str = ""
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Configurable matching engine weights (must sum to 1.0)
    weight_proximity: float = 0.35
    weight_time_feasibility: float = 0.25
    weight_demand: float = 0.20
    weight_capacity: float = 0.10
    weight_category_dietary: float = 0.10
    max_match_distance_km: float = 35.0

    # Configurable illustrative impact conversion factors
    kg_per_potential_meal: float = 0.4
    co2e_factor_per_kg: float = 2.5

    # v2 Feature Flags (disabled by default until verified)
    disable_all_v2_flags: bool = False
    flag_smart_split_allocation: bool = False
    flag_emergency_rescue: bool = False
    flag_surplus_forecasting: bool = False
    flag_demand_intelligence: bool = False
    flag_route_optimisation: bool = False
    flag_digital_food_passport: bool = False
    flag_volunteer_network: bool = False
    flag_waste_recovery: bool = False
    flag_recurring_donations: bool = False
    flag_event_rescue: bool = False
    flag_ai_copilot: bool = False
    flag_advanced_analytics: bool = False
    flag_admin_verification: bool = False
    flag_push_notifications: bool = False
    flag_multilingual_support: bool = False
    flag_pwa_support: bool = False
    flag_food_image_recognition: bool = False
    flag_cold_chain_monitoring: bool = False
    flag_csr_portal: bool = False

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def service_key(self) -> str:
        return self.supabase_service_role_key or self.supabase_service_role_KEY

    @property
    def jwt_issuer(self) -> str:
        if self.supabase_jwt_issuer:
            return self.supabase_jwt_issuer.rstrip("/")
        if self.supabase_url:
            return f"{self.supabase_url.rstrip('/')}/auth/v1"
        return ""


@lru_cache
def get_settings() -> Settings:
    return Settings()

