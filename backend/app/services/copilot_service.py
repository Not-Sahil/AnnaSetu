import re
from typing import Any, Dict, List
from pydantic import BaseModel


class CopilotDraftExtraction(BaseModel):
    language_detected: str
    title: str
    category: str
    dietary_type: str
    quantity: float
    unit: str
    pickup_time_hint: str
    missing_required_fields: List[str]
    assistant_reply: str
    requires_user_confirmation: bool = True
    safety_notice: str = (
        "Draft only: AnnaSetu AI Copilot never invents expiry times, allergens, or safety certifications."
    )


def extract_donation_draft_multilingual(text: str, language: str = "en") -> CopilotDraftExtraction:
    """
    Deterministic task-oriented multilingual parser (English, Hindi, Marathi)
    with structured JSON output. Serves as both standalone fallback and post-LLM validator.
    Never invents expiry, allergens, or safety certification.
    """
    lower = text.lower()

    # Language detection
    if any(w in lower for w in ["mere", "hai", "hain", "baje", "shaam", "subah", "bache"]):
        lang = "hi"
    elif any(w in lower for w in ["ahe", "aahe", "krupaya", "bhaji", "poli", "sankali"]):
        lang = "mr"
    else:
        lang = language

    # Quantity extraction
    qty_match = re.search(r"(\d+(?:\.\d+)?)", text)
    quantity = float(qty_match.group(1)) if qty_match else 20.0

    # Unit extraction
    if any(w in lower for w in ["kg", "kilo", "kilogram"]):
        unit = "kg"
    elif any(w in lower for w in ["box", "boxes", "dabba"]):
        unit = "boxes"
    elif any(w in lower for w in ["packet", "packets", "pack"]):
        unit = "packets"
    else:
        unit = "portions"

    # Dietary detection
    if "vegan" in lower:
        diet = "vegan"
    elif any(w in lower for w in ["non-veg", "non veg", "chicken", "mutton", "fish", "egg"]):
        diet = "non_vegetarian"
    elif any(w in lower for w in ["veg", "shakahari", "dal", "paneer", "roti", "poha"]):
        diet = "vegetarian"
    else:
        diet = "other"

    # Category detection
    if any(w in lower for w in ["bread", "bakery", "croissant", "bun", "cake", "loaf"]):
        category = "bakery"
        default_title = "Surplus Bakery Assortment"
    elif any(w in lower for w in ["fruit", "apple", "banana", "tomato", "vegetable", "sabzi"]):
        category = "fruits_vegetables"
        default_title = "Fresh Fruits & Vegetables"
    elif any(w in lower for w in ["milk", "curd", "paneer", "dairy"]):
        category = "dairy"
        default_title = "Surplus Dairy Items"
    elif any(w in lower for w in ["snack", "biscuit", "packet", "canned", "packaged"]):
        category = "packaged_food"
        default_title = "Sealed Packaged Food"
    else:
        category = "cooked_meals"
        default_title = f"{diet.replace('_', '-').title()} Meals" if diet != "other" else "Cooked Surplus Meals"

    # Explicit pickup time hint (without fabricating date/expiry)
    time_match = re.search(r"(\d{1,2}(?::\d{2})?\s*(?:am|pm|baje))", lower)
    pickup_hint = time_match.group(1) if time_match else "Not specified — please set pickup window"

    missing = [
        "Preparation date & time",
        "Declared safe-consume-by deadline",
        "Known allergens disclosure",
        "Storage conditions & pickup address",
        "9-point donor food handling checklist",
    ]

    if lang == "hi":
        reply = (
            f"Draft तैयार है: {int(quantity)} {unit} ({default_title}), संभावित पिकअप संकेत: {pickup_hint}. "
            "कृपया पकाने का समय, सुरक्षित उपभोग की समय-सीमा, एलर्जी और सुरक्षा चेकलिस्ट स्वयं दर्ज करके पुष्टि करें।"
        )
    elif lang == "mr":
        reply = (
            f"मसुदा तयार आहे: {int(quantity)} {unit} ({default_title}), पिकअप वेळ संकेत: {pickup_hint}. "
            "कृपया अन्न तयार करण्याची वेळ, सुरक्षित वापर मुदत, अॅलर्जी आणि सुरक्षा तपासणी यादी स्वतः तपासून प्रकाशित करा."
        )
    else:
        reply = (
            f"Draft extracted: {int(quantity)} {unit} ({default_title}), pickup hint: {pickup_hint}. "
            "Please confirm preparation time, declared safe-consume-by deadline, allergens, storage conditions, and handling checklist before publishing."
        )

    return CopilotDraftExtraction(
        language_detected=lang,
        title=default_title,
        category=category,
        dietary_type=diet,
        quantity=quantity,
        unit=unit,
        pickup_time_hint=pickup_hint,
        missing_required_fields=missing,
        assistant_reply=reply,
    )


def suggest_food_from_filename_or_hint(filename: str) -> Dict[str, Any]:
    """
    Lightweight fallback food image suggestion helper.
    Explicitly refuses to infer safety, expiry, allergens, or weight from images.
    """
    low = filename.lower()
    if any(k in low for k in ["bread", "bakery", "croissant", "cake"]):
        cat, title = "bakery", "Artisan Bakery Items"
    elif any(k in low for k in ["fruit", "veg", "produce", "banana", "apple", "tomato"]):
        cat, title = "fruits_vegetables", "Fresh Produce"
    elif any(k in low for k in ["milk", "curd", "dairy"]):
        cat, title = "dairy", "Dairy Products"
    else:
        cat, title = "cooked_meals", "Prepared Meals"

    return {
        "suggested_category": cat,
        "suggested_title": title,
        "confidence_note": "Visual category suggestion only — donor confirmation required.",
        "safety_disclaimer": "Cannot infer food safety, actual expiry time, microbial state, hidden allergens, or accurate weight from an image.",
    }

