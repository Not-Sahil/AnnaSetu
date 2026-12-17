"""
Server-side script to provision isolated demo users and dynamic Mumbai/Navi Mumbai demo data
into a configured Supabase project using SUPABASE_SERVICE_ROLE_KEY.

Usage:
  cd backend
  python scripts/seed_demo.py
"""
import os
import sys
from pathlib import Path
import httpx
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().strip('"').strip("'").rstrip("/")
SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip().strip('"').strip("'")

DEMO_USERS = [
    {
        "id": "11111111-1111-4111-8111-111111111101",
        "email": "donor.demo@annasetu.org",
        "password": os.getenv("DEMO_DONOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Rohan Kulkarni",
            "organisation_name": "Sahyadri Grand Kitchen",
            "role": "donor",
            "organisation_type": "Restaurant",
            "phone": "+91-98201-11201",
            "address": "Plot 14, Gokhale Road, Dadar West",
            "city": "Mumbai",
            "postal_code": "400028",
            "latitude": "19.0178",
            "longitude": "72.8302",
            "is_demo": True,
        },
    },
    {
        "id": "11111111-1111-4111-8111-111111111102",
        "email": "bakery.demo@annasetu.org",
        "password": os.getenv("DEMO_DONOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Meera Dsouza",
            "organisation_name": "Bandra Hearth Bakery",
            "role": "donor",
            "organisation_type": "Bakery",
            "phone": "+91-98201-11202",
            "address": "16th Road, Pali Hill, Bandra West",
            "city": "Mumbai",
            "postal_code": "400050",
            "latitude": "19.0607",
            "longitude": "72.8295",
            "is_demo": True,
        },
    },
    {
        "id": "11111111-1111-4111-8111-111111111103",
        "email": "hotel.demo@annasetu.org",
        "password": os.getenv("DEMO_DONOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Arjun Nair",
            "organisation_name": "Vashi Emerald Banquets",
            "role": "donor",
            "organisation_type": "Hotel",
            "phone": "+91-98201-11203",
            "address": "Sector 17, Palm Beach Road, Vashi",
            "city": "Navi Mumbai",
            "postal_code": "400703",
            "latitude": "19.0745",
            "longitude": "72.9978",
            "is_demo": True,
        },
    },
    {
        "id": "22222222-2222-4222-8222-222222222201",
        "email": "collector.demo@annasetu.org",
        "password": os.getenv("DEMO_COLLECTOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Ananya Deshmukh",
            "organisation_name": "Dadar Seva Community Kitchen",
            "role": "collector",
            "organisation_type": "Community Kitchen",
            "phone": "+91-98202-22301",
            "address": "Dr. Ambedkar Road, Dadar East",
            "city": "Mumbai",
            "postal_code": "400014",
            "latitude": "19.0195",
            "longitude": "72.8432",
            "is_demo": True,
        },
    },
    {
        "id": "22222222-2222-4222-8222-222222222202",
        "email": "foodbank.demo@annasetu.org",
        "password": os.getenv("DEMO_COLLECTOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Imran Shaikh",
            "organisation_name": "Mahim Hope Food Bank",
            "role": "collector",
            "organisation_type": "Food Bank",
            "phone": "+91-98202-22302",
            "address": "L.J. Road, Mahim West",
            "city": "Mumbai",
            "postal_code": "400016",
            "latitude": "19.0368",
            "longitude": "72.8423",
            "is_demo": True,
        },
    },
    {
        "id": "22222222-2222-4222-8222-222222222203",
        "email": "shelter.demo@annasetu.org",
        "password": os.getenv("DEMO_COLLECTOR_PASSWORD", "AnnaSetuDemo!2026"),
        "metadata": {
            "full_name": "Priya Sawant",
            "organisation_name": "Nerul Annapurna Shelter",
            "role": "collector",
            "organisation_type": "Shelter",
            "phone": "+91-98202-22303",
            "address": "Sector 19, Nerul East",
            "city": "Navi Mumbai",
            "postal_code": "400706",
            "latitude": "19.0330",
            "longitude": "73.0297",
            "is_demo": True,
        },
    },
]


def main() -> int:
    if not SUPABASE_URL or not SERVICE_KEY:
        print("Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env")
        return 1

    if SERVICE_KEY.startswith("sb_secret_"):
        # Support newer Supabase sb_secret_ keys directly via Auth Admin REST API
        headers = {
            "apikey": SERVICE_KEY,
            "Authorization": f"Bearer {SERVICE_KEY}",
            "Content-Type": "application/json",
        }
        with httpx.Client(timeout=15.0) as http:
            for user in DEMO_USERS:
                resp = http.post(
                    f"{SUPABASE_URL}/auth/v1/admin/users",
                    headers=headers,
                    json={
                        "email": user["email"],
                        "password": user["password"],
                        "email_confirm": True,
                        "user_metadata": user["metadata"],
                    },
                )
                if resp.status_code in (200, 201):
                    print(f"Created demo auth user: {user['email']}")
                else:
                    print(f"Skipping/existing {user['email']}: {resp.status_code} {resp.text}")
        print("Auth users provisioned. Next, run supabase/seed/demo_seed.sql in the Supabase SQL Editor.")
        return 0

    if "." not in SERVICE_KEY:
        print(
            "Error: SUPABASE_SERVICE_ROLE_KEY does not look like a valid JWT (eyJ...) or sb_secret_ key. "
            "Copy the Legacy 'service_role' key from Supabase Dashboard -> Project Settings -> API Keys."
        )
        return 1

    client = create_client(SUPABASE_URL, SERVICE_KEY)
    for user in DEMO_USERS:
        try:
            client.auth.admin.create_user(
                {
                    "email": user["email"],
                    "password": user["password"],
                    "email_confirm": True,
                    "user_metadata": user["metadata"],
                }
            )
            print(f"Created demo auth user: {user['email']}")
        except Exception as exc:
            print(f"Skipping/existing {user['email']}: {exc}")

    print("Auth users provisioned. Next, run supabase/seed/demo_seed.sql in the Supabase SQL Editor.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

