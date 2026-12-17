from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel

from app.services.copilot_service import (
    CopilotDraftExtraction,
    extract_donation_draft_multilingual,
    suggest_food_from_filename_or_hint,
)
from app.utils.feature_flags import require_feature
from app.utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/api/v2", tags=["AnnaSetu v2 Copilot & Vision"])


class CopilotParseRequest(BaseModel):
    text: str
    language: str = "en"


@router.post("/copilot/parse-donation", response_model=CopilotDraftExtraction)
def copilot_parse_donation(
    payload: CopilotParseRequest,
    _flag: bool = Depends(require_feature("aiCopilot")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    return extract_donation_draft_multilingual(payload.text, language=payload.language)


@router.post("/vision/suggest")
async def vision_suggest_food(
    file: UploadFile = File(...),
    _flag: bool = Depends(require_feature("foodImageRecognition")),
    _user: AuthenticatedUser = Depends(get_current_user),
):
    _ = await file.read()
    return suggest_food_from_filename_or_hint(file.filename or "food.jpg")

