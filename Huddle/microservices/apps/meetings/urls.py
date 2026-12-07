from django.urls import path
from . import views
from . import MeetingViews as meeting_views
from . import sdk_views

urlpatterns = [
    # --- Auth & Super Admin Dashboard ---
    path("login/", views.CustomLoginView.as_view(), name="login"),
    path("signup/", views.SignupView.as_view(), name="signup"),
    path("super-admin/dashboard/", views.SuperAdminDashboardView.as_view(), name="super_admin_dashboard"),

    # --- Embeddable SDK Endpoints (pk_ / sk_) ---
    path("sdk/session/", sdk_views.SdkSessionView.as_view(), name="api_sdk_session"),
    path("sdk/session/refresh/", sdk_views.SdkSessionRefreshView.as_view(), name="api_sdk_session_refresh"),
    path("sdk/meetings/", sdk_views.SdkMeetingListView.as_view(), name="api_sdk_meeting_list"),
    path("sdk/meetings/schedule/", sdk_views.SdkScheduleMeetingView.as_view(), name="api_sdk_meeting_schedule"),
    path("sdk/meetings/<str:meeting_id>/join/", sdk_views.SdkMeetingJoinView.as_view(), name="api_sdk_meeting_join"),

    # --- Meeting Management API ---
    path("meeting/schedule/", meeting_views.ScheduleMeetingView.as_view(), name="api_schedule_meeting"),
    path("meetings/", meeting_views.ListMeetingsView.as_view(), name="api_list_meetings"),
    path("meeting/validate/<str:company>/<str:api_key>/<uuid:meeting_id>/", meeting_views.ValidateMeetingView.as_view(), name="api_validate_meeting"),
    path("meeting/validate-lobby/<str:meeting_id>/", meeting_views.ValidateMeetingView.as_view(), name="api_validate_lobby"),
    path("meeting/invite/", meeting_views.InviteParticipantView.as_view(), name="api_invite_participant"),

    # --- LiveKit Integration ---
    path("meetings/token/", meeting_views.LiveKitTokenView.as_view(), name="api_livekit_token"),
    path("meetings/moderate/", meeting_views.LiveKitModerationView.as_view(), name="api_livekit_moderate"),
    path("meetings/webhook/", meeting_views.LiveKitWebhookView.as_view(), name="api_livekit_webhook"),

    # --- Real-Time Messaging ---
    path("chat/<str:meeting_id>/", meeting_views.ChatMessageView.as_view(), name="api_chat"),
    path("transcript/<str:meeting_id>/", meeting_views.TranscriptView.as_view(), name="api_transcript"),

    # --- Participant State ---
    path("meetings/participant/<uuid:meeting_id>/<uuid:user_id>/", meeting_views.ParticipantStateView.as_view(), name="api_cbv_get_participant"),
    path("meetings/participant/update/", meeting_views.UpdateParticipantStateView.as_view(), name="api_cbv_update_participant"),
    path("meetings/participants/<uuid:meeting_id>/", views.get_all_participants, name="api_get_all_participants"),

    # --- Real-Time Meeting Controls ---
    path("meetings/toggle-mic/", views.toggle_mic, name="api_toggle_mic"),
    path("meetings/start-recording/", views.start_recording, name="api_start_recording"),
    path("meetings/stop-recording/", views.stop_recording, name="api_stop_recording"),
    path("meetings/start-screen-share/", views.start_screen_share, name="api_start_screen_share"),
    path("meetings/stop-screen-share/", views.stop_screen_share, name="api_stop_screen_share"),
    path("meetings/current-screen-sharer/<str:meeting_link>/", views.current_screen_sharer, name="api_current_screen_sharer"),
]
