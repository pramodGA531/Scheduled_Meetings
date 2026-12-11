import secrets
from django.shortcuts import render, redirect
from django.contrib.auth.mixins import LoginRequiredMixin
from django.views import View
from django.contrib import messages
from django.contrib.auth.hashers import make_password, check_password
from urllib.parse import urlencode
from django.contrib.auth.views import LoginView
from django.contrib.auth.forms import UserCreationForm
from django.urls import reverse_lazy
from django.views.generic import CreateView
from .models import *
from .services import create_sdk_key_pair
import time
import jwt
from django.http import JsonResponse
from django.conf import settings
from django.contrib.auth.decorators import login_required

@login_required
def livekit_token(request, room_uuid):
    api_key = getattr(settings, "LIVEKIT_API_KEY", "devkey")
    api_secret = getattr(settings, "LIVEKIT_API_SECRET", "secret")
    
    now = int(time.time())
    video_grants = {
        "roomJoin": True,
        "room": str(room_uuid),
        "canPublish": True,
        "canSubscribe": True,
        "canPublishData": True,
    }
    
    payload = {
        "exp": now + 86400,  # 24 hours
        "iss": api_key,
        "sub": str(request.user.id),
        "nbf": now - 60,
        "video": video_grants,
        "name": request.user.username,
    }
    
    token = jwt.encode(payload, api_secret, algorithm="HS256")
    if isinstance(token, bytes):
        token = token.decode("utf-8")
    
    return JsonResponse({
        "token": token,
        "url": getattr(settings, "LIVEKIT_URL", "http://localhost:7880")
    })

class CustomLoginView(LoginView):
    template_name = 'auth/login.html'
    redirect_authenticated_user = True
    
    def get_success_url(self):
        redirect_to = self.request.POST.get(
            self.redirect_field_name, 
            self.request.GET.get(self.redirect_field_name, "")
        )
        print(f"DEBUG CustomLoginView: redirect_to='{redirect_to}', FRONTEND_URL='{settings.FRONTEND_URL}'")
        
        if redirect_to and redirect_to.startswith(settings.FRONTEND_URL):
            print(f"DEBUG CustomLoginView: MATCHED frontend url, returning {redirect_to}")
            return redirect_to
            
        url = self.get_redirect_url()
        print(f"DEBUG CustomLoginView: did NOT match, returning get_redirect_url '{url}' or super '{super().get_success_url()}'")
        return url or super().get_success_url()
    
    def form_invalid(self, form):
        messages.error(self.request, "Invalid username or password.")
        return super().form_invalid(form)

class SignupView(CreateView):
    form_class = UserCreationForm
    template_name = 'auth/signup.html'
    success_url = reverse_lazy('login')
    
    def get_success_url(self):
        url = super().get_success_url()
        next_url = self.request.POST.get('next') or self.request.GET.get('next')
        if next_url:
            return f"{url}?{urlencode({'next': next_url})}"
        return url
    
    def form_valid(self, form):
        messages.success(self.request, "Account created successfully! Please log in.")
        return super().form_valid(form)

    def form_invalid(self, form):
        messages.error(self.request, "Could not create account. Please check the errors below.")
        return super().form_invalid(form)

def _parse_origins(raw_origins: str) -> list[str]:
    if not raw_origins:
        return []
    parts = [part.strip() for part in raw_origins.replace("\n", ",").split(",")]
    return sorted({part for part in parts if part})


class SuperAdminDashboardView(LoginRequiredMixin, View):
    template_name = 'super_admin/dashboard.html'

    def get(self, request, *args, **kwargs):
        if not request.user.is_superuser:
            messages.error(request, "You do not have permission to access the dashboard.")
            return redirect('/')

        products = Product.objects.all().order_by('-created_at')
        api_keys = ProductApiKey.objects.select_related('product').order_by('-created_at')
        generated_key_pair = request.session.pop('generated_key_pair', None)

        context = {
            'products': products,
            'api_keys': api_keys,
            'generated_key_pair': generated_key_pair,
        }
        return render(request, self.template_name, context)

    def post(self, request, *args, **kwargs):
        if not request.user.is_superuser:
            return redirect('/')

        action = request.POST.get('action')

        if action == 'create_product':
            name = (request.POST.get('name') or '').strip()
            slug = (request.POST.get('slug') or '').strip()
            status = request.POST.get('status', 'active')
            webhook_url = (request.POST.get('webhook_url') or '').strip()
            origins = _parse_origins(request.POST.get('allowed_origins', '')) or [
                'http://localhost:3000',
                'http://127.0.0.1:3000',
            ]

            if not name or not slug:
                messages.error(request, "Product name and slug are required.")
            elif Product.objects.filter(slug=slug).exists():
                messages.error(request, f"Product with slug '{slug}' already exists.")
            else:
                Product.objects.create(
                    name=name,
                    slug=slug,
                    status=status,
                    webhook_url=webhook_url,
                    allowed_origins=origins,
                )
                messages.success(request, f"Product '{name}' registered successfully.")

        elif action == 'generate_api_key':
            product_id = request.POST.get('product_id')
            environment = request.POST.get('environment', 'live')
            if environment not in ('live', 'test'):
                environment = 'live'
            try:
                rate_limit = max(0, int(request.POST.get('rate_limit') or 0))
            except (TypeError, ValueError):
                rate_limit = 0
            extra_origins = _parse_origins(request.POST.get('allowed_origins', ''))

            try:
                product = Product.objects.get(id=product_id)
                if extra_origins:
                    merged_origins = sorted(set(product.allowed_origins or []) | set(extra_origins))
                    product.allowed_origins = merged_origins
                    product.save(update_fields=['allowed_origins'])

                raw_pk, raw_sk, _, _ = create_sdk_key_pair(
                    product,
                    environment=environment,
                    rate_limit=rate_limit,
                )
                request.session['generated_key_pair'] = {
                    'product_name': product.name,
                    'product_slug': product.slug,
                    'environment': environment,
                    'public_key': raw_pk,
                    'secret_key': raw_sk,
                }
                messages.success(
                    request,
                    f"Generated paired pk_ and sk_ keys for {product.name} ({environment}). Copy them below — they will not be shown again.",
                )
            except Product.DoesNotExist:
                messages.error(request, "Selected product does not exist.")

        elif action == 'toggle_key_status':
            key_id = request.POST.get('key_id')
            try:
                api_key = ProductApiKey.objects.get(id=key_id)
                api_key.is_active = not api_key.is_active
                api_key.save(update_fields=['is_active'])
                state_label = "activated" if api_key.is_active else "revoked"
                messages.success(request, f"Key {api_key.key_prefix}... has been {state_label}.")
            except ProductApiKey.DoesNotExist:
                messages.error(request, "Selected API key does not exist.")

        return redirect('super_admin_dashboard')


from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.http import JsonResponse
from django.utils.timezone import now
from django.core.cache import cache
import json

from .models import Recording
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def _require_api_key(request):
    """Validate X-Api-Key header against active ProductApiKey records."""
    raw_api_key = request.headers.get("X-Api-Key")
    if not raw_api_key:
        return JsonResponse({"error": "X-Api-Key header is required"}, status=401)
    for api_key_obj in ProductApiKey.objects.filter(is_active=True):
        if check_password(raw_api_key, api_key_obj.api_key_hash):
            return None
    return JsonResponse({"error": "Invalid API Key"}, status=401)


def _parse_json_body(request):
    try:
        return json.loads(request.body or b"{}"), None
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, JsonResponse({"error": "Invalid JSON body"}, status=400)


# ─────────────────────────────────────────────────────────────────────────────
# CACHE-ONLY participant state helpers
# (No DB ParticipantState writes — avoids ForeignKey/migration issues with
#  raw string userIds coming from the frontend.)
# ─────────────────────────────────────────────────────────────────────────────

def _state_key(meeting_uuid, user_id):
    return f"pstate:{meeting_uuid}:{user_id}"

def _get_state(meeting_uuid, user_id, username=""):
    key = _state_key(meeting_uuid, user_id)
    state = cache.get(key)
    if state is None:
        state = {
            "user_id": user_id,
            "username": username or f"User_{user_id}",
            "mic_on": True,
            "video_on": True,
            "hand_raised": False,
        }
        cache.set(key, state, timeout=None)
    return state

def _save_state(meeting_uuid, user_id, state):
    cache.set(_state_key(meeting_uuid, user_id), state, timeout=None)

    # Also keep a set of known user_ids for this meeting so get_all_participants works
    members_key = f"pstate_members:{meeting_uuid}"
    members = cache.get(members_key) or set()
    members.add(user_id)
    cache.set(members_key, members, timeout=None)


@csrf_exempt
def toggle_mic(request):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        user_id = data.get("user_id")
        meeting_id = data.get("meeting_id")
        mic_on = data.get("mic_on")
        username = data.get("username", f"User_{user_id}")

        meeting = get_meeting_by_identifier(meeting_id)
        if not meeting:
            return JsonResponse({"error": "Meeting not found"}, status=404)

        meeting_uuid = str(meeting.id)
        state = _get_state(meeting_uuid, user_id, username)
        state["mic_on"] = bool(mic_on)
        _save_state(meeting_uuid, user_id, state)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"participants_{meeting_uuid}",
            {
                "type": "participant_update",
                "data": {
                    "event": "state_changed",
                    "user_id": user_id,
                    "username": state["username"],
                    "mic_on": state["mic_on"],
                    "video_on": state["video_on"],
                    "hand_raised": state["hand_raised"],
                }
            }
        )

        return JsonResponse({"message": "Mic state updated", "mic_on": state["mic_on"]})
    return JsonResponse({"error": "Only POST allowed"}, status=400)


from uuid import UUID

def get_meeting_by_identifier(meeting_identifier):
    if not meeting_identifier:
        return None
    try:
        if isinstance(meeting_identifier, UUID):
            uuid_value = meeting_identifier
        else:
            uuid_value = UUID(str(meeting_identifier))
        return Meeting.objects.get(id=uuid_value)
    except (ValueError, TypeError, Meeting.DoesNotExist):
        return Meeting.objects.filter(meeting_code=str(meeting_identifier)).first()


@csrf_exempt
def start_recording(request):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        meeting_link = data.get("meeting_link")
        started_by = data.get("started_by")

        meeting_session = None
        if meeting_link:
            parts = [p.strip() for p in meeting_link.split("/") if p.strip()]
            for part in parts:
                meeting = get_meeting_by_identifier(part)
                if meeting:
                    meeting_session = MeetingSession.objects.filter(meeting=meeting, status="active").first()
                    break

        recording = Recording.objects.create(
            meeting_session=meeting_session,
            meeting_link=meeting_link,
            started_by=started_by,
            processing_status="STARTED"
        )

        cache.set(
            f"meeting:{meeting_link}:recording",
            {"recording": True, "recording_id": recording.id},
            timeout=None
        )

        return JsonResponse({"message": "Recording Started", "recording_id": recording.id})
    return JsonResponse({"error": "Only POST allowed"}, status=400)


@csrf_exempt
def stop_recording(request):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        recording_id = data.get("recording_id")
        meeting_link = data.get("meeting_link")

        try:
            recording = Recording.objects.get(id=recording_id)
        except Recording.DoesNotExist:
            return JsonResponse({"error": "Recording session not found"}, status=404)

        recording.processing_status = "STOPPED"
        recording.ended_at = now()
        duration = (recording.ended_at - recording.started_at).seconds
        recording.duration_seconds = duration
        recording.save()

        cache.set(f"meeting:{meeting_link}:recording", {"recording": False}, timeout=None)

        return JsonResponse({"message": "Recording Stopped", "duration": duration})
    return JsonResponse({"error": "Only POST allowed"}, status=400)


@csrf_exempt
def start_screen_share(request):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        meeting_link = data.get("meeting_link")
        user_id = data.get("user_id")

        if not meeting_link or not user_id:
            return JsonResponse({"message": "Missing data"}, status=400)

        key = f"meeting:{meeting_link}:screen_share"
        current = cache.get(key)

        if current:
            return JsonResponse({"message": "Someone is already sharing screen", "current_user": current.get("user_id")}, status=400)

        cache.set(key, {"user_id": user_id, "started_at": int(now().timestamp())}, timeout=None)
        return JsonResponse({"message": "Screen sharing started", "user_id": user_id})
    return JsonResponse({"error": "Only POST allowed"}, status=400)


@csrf_exempt
def stop_screen_share(request):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        meeting_link = data.get("meeting_link")
        user_id = data.get("user_id")

        if not meeting_link or not user_id:
            return JsonResponse({"message": "Missing data"}, status=400)

        key = f"meeting:{meeting_link}:screen_share"
        current = cache.get(key)

        if not current:
            return JsonResponse({"message": "No active screen share"}, status=400)
        if current.get("user_id") != user_id:
            return JsonResponse({"message": "You are not the active screen sharer"}, status=403)

        cache.delete(key)
        return JsonResponse({"message": "Screen sharing stopped"})
    return JsonResponse({"error": "Only POST allowed"}, status=400)


def current_screen_sharer(request, meeting_link):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    key = f"meeting:{meeting_link}:screen_share"
    screen_share = cache.get(key)
    return JsonResponse({"screen_share": screen_share})


@csrf_exempt
def get_participant(request, meeting_id, user_id):
    """
    ✅ FIX: DB కాదు — cache నుండి participant state తీసుకుంటున్నాం.
    DB లో raw userId తో User object లేదు కాబట్టి 404 వస్తోంది.
    Cache లో ఉంటే return చేస్తాం, లేకపోతే 404 — frontend fetchParticipantState లో
    404 వస్తే default state తో start అవుతుంది (అది already handle అయింది).
    """
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    meeting = get_meeting_by_identifier(meeting_id)
    if not meeting:
        return JsonResponse({"error": "Meeting not found"}, status=404)

    meeting_uuid = str(meeting.id)
    key = _state_key(meeting_uuid, user_id)
    state = cache.get(key)

    if not state:
        return JsonResponse({"error": "Participant not found"}, status=404)

    return JsonResponse({"data": state})


@csrf_exempt
def update_participant(request):
    """
    ✅ FIX: Cache లో state save చేస్తున్నాం + participants group కి కూడా
    broadcast చేస్తున్నాం (hand raise real-time update కోసం).
    """
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err

        user_id = data.get("user_id")
        meeting_id = data.get("meeting_id")
        username = data.get("username", f"User_{user_id}")
        mic_on = data.get("mic_on")
        video_on = data.get("video_on")
        hand_raised = data.get("hand_raised")

        meeting = get_meeting_by_identifier(meeting_id)
        if not meeting:
            return JsonResponse({"error": "Meeting not found"}, status=404)

        meeting_uuid = str(meeting.id)
        state = _get_state(meeting_uuid, user_id, username)

        if username:
            state["username"] = username
        if mic_on is not None:
            state["mic_on"] = bool(mic_on)
        if video_on is not None:
            state["video_on"] = bool(video_on)
        if hand_raised is not None:
            state["hand_raised"] = bool(hand_raised)

        _save_state(meeting_uuid, user_id, state)

        channel_layer = get_channel_layer()

        # Broadcast to participants group
        async_to_sync(channel_layer.group_send)(
            f"participants_{meeting_uuid}",
            {
                "type": "participant_update",
                "data": {
                    "event": "state_changed",
                    "user_id": user_id,
                    "username": state["username"],
                    "mic_on": state["mic_on"],
                    "video_on": state["video_on"],
                    "hand_raised": state["hand_raised"],
                }
            }
        )

        return JsonResponse({
            "message": "Participant updated",
            "data": {
                "user_id": user_id,
                "username": state["username"],
                "meeting_id": meeting_id,
                "mic_on": state["mic_on"],
                "video_on": state["video_on"],
                "hand_raised": state["hand_raised"],
            }
        })

    return JsonResponse({"error": "Only POST allowed"}, status=400)


@csrf_exempt
def get_all_participants(request, meeting_id):
    auth_err = _require_api_key(request)
    if auth_err:
        return auth_err
    meeting = get_meeting_by_identifier(meeting_id)
    if not meeting:
        return JsonResponse({"data": []})

    meeting_uuid = str(meeting.id)
    by_user = {}

    try:
        members_key = f"pstate_members:{meeting_uuid}"
        members = cache.get(members_key) or set()
        if isinstance(members, (set, list, tuple)):
            for uid in members:
                state = cache.get(_state_key(meeting_uuid, uid))
                if isinstance(state, dict):
                    uid_str = str(state.get("user_id") or uid)
                    by_user[uid_str] = {
                        "user_id": uid_str,
                        "username": state.get("username") or "",
                        "mic_on": bool(state.get("mic_on", True)),
                        "video_on": bool(state.get("video_on", True)),
                        "hand_raised": bool(state.get("hand_raised", False)),
                    }
    except Exception:
        pass

    try:
        db_states = ParticipantState.objects.filter(meeting=meeting).select_related("user")
        for ps in db_states:
            uid_str = str(ps.user_id)
            if uid_str not in by_user:
                by_user[uid_str] = {
                    "user_id": uid_str,
                    "username": ps.username or (ps.user.name if ps.user else ""),
                    "mic_on": bool(ps.mic_on),
                    "video_on": bool(ps.video_on),
                    "hand_raised": bool(ps.hand_raised),
                }
    except Exception:
        pass

    return JsonResponse({"data": list(by_user.values())})