import datetime

from django.conf import settings
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.jwt_utils import mint_sdk_session_token
from .livekit_utils import generate_join_token
from .MeetingViews import (
    generate_meeting_code,
    get_meeting_by_identifier,
    get_or_create_product_user,
    is_user_invited_to_scheduled_meeting,
)
from .models import Meeting, MeetingParticipant, User
from .permissions import HasPublicAPIKey, HasSecretAPIKey
from .tasks import send_meeting_invitation_email


def _resolve_sdk_user(product, jwt_user) -> User:
    ext_id = getattr(jwt_user, "external_user_id", "") or getattr(jwt_user, "user_id", "") or jwt_user.email
    user, _ = User.objects.get_or_create(
        product=product,
        external_user_id=str(ext_id),
        defaults={
            "email": jwt_user.email,
            "name": jwt_user.name or jwt_user.username,
            "role": getattr(jwt_user, "role", "participant") or "participant",
        },
    )
    return user


class SdkSessionView(APIView):
    """
    Server-to-server endpoint (authenticated with X-Api-Secret: sk_...)
    Upserts the host's user under this Product and mints a short-lived SDK Session JWT.
    """

    authentication_classes = []
    permission_classes = [HasSecretAPIKey]

    def post(self, request):
        product = request._request.api_key_product
        data = request.data or {}

        external_user_id = str(data.get("external_user_id") or "").strip()
        email = str(data.get("email") or "").strip()
        name = str(data.get("name") or "").strip()
        avatar_url = str(data.get("avatar_url") or "").strip()
        role = str(data.get("role") or "participant").strip()
        meeting_code = str(data.get("meeting_code") or "").strip()
        ttl_seconds = data.get("ttl_seconds", 900)

        if not external_user_id or not email:
            return Response(
                {"error": "external_user_id and email are required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user, created = User.objects.update_or_create(
            product=product,
            external_user_id=external_user_id,
            defaults={
                "email": email,
                "name": name or email.split("@")[0],
                "avatar_url": avatar_url or None,
                "role": role,
                "is_active": True,
            },
        )

        if meeting_code:
            meeting = get_meeting_by_identifier(meeting_code)
            if meeting and meeting.product_id == product.id:
                MeetingParticipant.objects.update_or_create(
                    meeting=meeting,
                    user=user,
                    defaults={
                        "role": role,
                        "invitation_status": "accepted",
                    },
                )

        token_data = mint_sdk_session_token(
            product_id=str(product.id),
            user_id=str(user.id),
            external_user_id=user.external_user_id,
            email=user.email,
            name=user.name,
            role=user.role,
            meeting_code=meeting_code,
            ttl_seconds=ttl_seconds,
        )

        return Response(
            {
                **token_data,
                "user": {
                    "id": str(user.id),
                    "external_user_id": user.external_user_id,
                    "email": user.email,
                    "name": user.name,
                    "role": user.role,
                    "created": created,
                },
            },
            status=status.HTTP_200_OK,
        )


class SdkSessionRefreshView(APIView):
    """Refreshes a short-lived SDK Session JWT using X-Api-Key (pk_...) + current Bearer token."""

    permission_classes = [HasPublicAPIKey, IsAuthenticated]

    def post(self, request):
        product = request._request.api_key_product
        user = _resolve_sdk_user(product, request.user)
        meeting_code = (request.data or {}).get("meeting_code") or getattr(request.user, "claims", {}).get("meeting_code", "")

        token_data = mint_sdk_session_token(
            product_id=str(product.id),
            user_id=str(user.id),
            external_user_id=user.external_user_id,
            email=user.email,
            name=user.name,
            role=user.role,
            meeting_code=meeting_code,
        )
        return Response(token_data, status=status.HTTP_200_OK)


class SdkMeetingJoinView(APIView):
    """
    Client SDK endpoint (X-Api-Key: pk_... + Origin check + Bearer <session_token>).
    Returns meeting metadata, LiveKit SFU token, and WebSocket URL for the embeddable widget.
    """

    permission_classes = [HasPublicAPIKey, IsAuthenticated]

    def get(self, request, meeting_id):
        product = request._request.api_key_product
        meeting = get_meeting_by_identifier(meeting_id)
        if not meeting or meeting.product_id != product.id:
            return Response({"error": "Meeting not found"}, status=status.HTTP_404_NOT_FOUND)

        if meeting.status == "completed":
            return Response(
                {"error": "This meeting has ended and cannot be joined again"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = _resolve_sdk_user(product, request.user)
        if not is_user_invited_to_scheduled_meeting(meeting, user.email):
            return Response(
                {"error": "You are not invited to this scheduled meeting."},
                status=status.HTTP_403_FORBIDDEN,
            )
        participant, _ = MeetingParticipant.objects.get_or_create(
            meeting=meeting,
            user=user,
            defaults={"role": user.role or "speaker", "invitation_status": "accepted"},
        )

        lk_role = "host" if participant.role == "host" or meeting.created_by_user_id == user.id else "speaker"
        livekit_token = generate_join_token(
            room_name=meeting.meeting_code,
            identity=str(user.id),
            name=user.name,
            role=lk_role,
        )

        lk_url = getattr(settings, "LIVEKIT_URL", "ws://localhost:7880")
        if lk_url.startswith("http"):
            lk_url = lk_url.replace("http", "ws", 1)
        ws_url = getattr(settings, "WS_URL", "")

        return Response(
            {
                "meeting": {
                    "id": str(meeting.id),
                    "title": meeting.title,
                    "description": meeting.description,
                    "meeting_code": meeting.meeting_code,
                    "status": meeting.status,
                    "is_waiting_room_enabled": meeting.is_waiting_room_enabled,
                },
                "user": {
                    "id": str(user.id),
                    "external_user_id": user.external_user_id,
                    "email": user.email,
                    "name": user.name,
                    "role": lk_role,
                },
                "livekit_url": lk_url,
                "ws_url": ws_url,
                "livekit_token": livekit_token,
            },
            status=status.HTTP_200_OK,
        )


class SdkScheduleMeetingView(APIView):
    """
    Client SDK endpoint (X-Api-Key: pk_... + Bearer <session_token>).
    Schedules an interview/meeting under the authenticated SDK user and product.
    """

    permission_classes = [HasPublicAPIKey, IsAuthenticated]

    def post(self, request):
        product = request._request.api_key_product
        user = _resolve_sdk_user(product, request.user)
        data = request.data or {}

        title = str(data.get("title") or "").strip()
        description = str(data.get("description") or "").strip()
        datetime_str = str(data.get("datetime") or "").strip()
        end_datetime_str = str(data.get("end_datetime") or "").strip()
        participant_emails = data.get("participant_emails") or []
        is_waiting_room_enabled = bool(data.get("is_waiting_room_enabled", False))

        if not title or not datetime_str:
            return Response(
                {"error": "title and datetime are required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        scheduled_dt = parse_datetime(datetime_str)
        if not scheduled_dt:
            return Response(
                {"error": "Invalid datetime format. Use ISO 8601."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        scheduled_end_dt = (
            parse_datetime(end_datetime_str)
            if end_datetime_str
            else scheduled_dt + datetime.timedelta(hours=1)
        )

        meeting_code = generate_meeting_code()
        meeting = Meeting.objects.create(
            product=product,
            created_by_user=user,
            title=title,
            description=description,
            meeting_code=meeting_code,
            status="scheduled",
            scheduled_start=scheduled_dt,
            scheduled_end=scheduled_end_dt,
            timezone="Asia/Kolkata",
            is_waiting_room_enabled=is_waiting_room_enabled,
        )

        MeetingParticipant.objects.get_or_create(
            meeting=meeting,
            user=user,
            defaults={"role": "host", "invitation_status": "accepted"},
        )

        clean_emails = [
            str(e).strip() for e in participant_emails if isinstance(e, str) and "@" in e
        ]
        for participant_email in clean_emails:
            p_user, _ = get_or_create_product_user(
                product=product,
                email=participant_email,
                defaults={
                    "name": participant_email.split("@")[0],
                    "external_user_id": participant_email,
                    "role": "participant",
                },
            )
            MeetingParticipant.objects.get_or_create(
                meeting=meeting,
                user=p_user,
                defaults={
                    "role": "participant",
                    "invited_by": user,
                    "invitation_status": "pending",
                },
            )

        if clean_emails:
            subject = f"Interview Invitation: {title}"
            message = (
                f"You have been invited to an interview.\n\n"
                f"TITLE: {title}\n"
                f"DATE: {scheduled_dt.strftime('%d %B %Y')}\n"
                f"TIME: {scheduled_dt.strftime('%I:%M %p')}\n"
                f"MEETING CODE: {meeting_code}\n"
            )
            try:
                send_meeting_invitation_email.delay(subject, message, clean_emails)
            except Exception as exc:
                print(f"[SdkScheduleMeetingView] Email task enqueue failed: {exc}")

        return Response(
            {
                "meeting": {
                    "id": str(meeting.id),
                    "title": meeting.title,
                    "description": meeting.description,
                    "meeting_code": meeting.meeting_code,
                    "status": meeting.status,
                    "scheduled_start": meeting.scheduled_start.isoformat(),
                    "scheduled_end": meeting.scheduled_end.isoformat() if meeting.scheduled_end else None,
                    "participants": clean_emails,
                }
            },
            status=status.HTTP_201_CREATED,
        )


class SdkMeetingListView(APIView):
    """
    Client SDK endpoint (X-Api-Key: pk_... + Bearer <session_token>).
    Lists scheduled and ongoing meetings for the authenticated SDK user under this product.
    """

    permission_classes = [HasPublicAPIKey, IsAuthenticated]

    def get(self, request):
        product = request._request.api_key_product
        user = _resolve_sdk_user(product, request.user)

        meetings = (
            Meeting.objects.filter(product=product, status__in=["scheduled", "ongoing"])
            .filter(participants__user=user)
            .distinct()
            .order_by("scheduled_start")
        )

        items = [
            {
                "id": str(m.id),
                "title": m.title,
                "description": m.description,
                "meeting_code": m.meeting_code,
                "status": m.status,
                "scheduled_start": m.scheduled_start.isoformat() if m.scheduled_start else None,
                "scheduled_end": m.scheduled_end.isoformat() if m.scheduled_end else None,
                "participants": [
                    p.user.email
                    for p in m.participants.select_related("user").all()
                    if p.user_id != user.id
                ],
            }
            for m in meetings
        ]

        return Response({"meetings": items}, status=status.HTTP_200_OK)
