import { useState, useEffect, useRef } from "react";

// Helper to detect mobile devices
const isMobileDevice = () => /Android|iPhone|iPad|iPod|WebOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
import { microserviceApi, getSdkConfig, getCurrentUser } from "../../services/api.js";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { Room, RoomEvent, Track, VideoPresets } from "livekit-client";
import { startScreenShare, stopScreenShare } from "../../api/meeting.js";
import { useLiveCaptions } from "../../hooks/useLiveCaptions.js";

const apiBaseUrl = import.meta.env.VITE_MICROSERVICE_URL || "";
// Derive WebSocket base URL from SDK apiBaseUrl (when embedded) or current browser host
const getWsBaseUrl = (backendWsUrl = "") => {
    const sdk = getSdkConfig();
    if (sdk.enabled && sdk.wsUrl) {
        return sdk.wsUrl;
    }
    if (backendWsUrl) {
        return backendWsUrl.replace(/\/$/, "");
    }
    if (sdk.enabled && sdk.apiBaseUrl) {
        return sdk.apiBaseUrl.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    }
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}`;
};

// Subcomponents
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import ReactionIcon from "./ReactionIcon.jsx";
import VideoStage from "./VideoStage.jsx";
import Sidebar from "./Sidebar.jsx";
import ScreenShareModule from "./ScreenShareModule.jsx";
import { AdjustViewModal } from "./AdjustViewModal.jsx";

// Pre-configured simulated participants for testing layout scaling and responsiveness
const BOT_NAMES = [
    "Sarah Jenkins", "Alex Rivera", "David Chen", "Priya Sharma",
    "Michael Scott", "Elena Rostova", "Marcus Vance", "Aisha Khan",
    "Lucas Silva", "Chloe Bennett", "Emma Watson", "Liam O'Connor",
    "Sophia Martinez", "Noah Kim", "Olivia Taylor", "Ethan Davis",
    "Ava Wilson", "Mason Anderson", "Isabella Thomas", "William Jackson",
    "Mia White", "James Harris", "Charlotte Martin", "Benjamin Thompson",
    "Amelia Garcia", "Elijah Martinez", "Harper Robinson", "Oliver Clark",
    "Evelyn Rodriguez", "Daniel Lewis", "Abigail Lee", "Matthew Walker",
    "Emily Hall", "Henry Allen", "Elizabeth Young", "Alexander Hernandez",
    "Mia King", "Samuel Wright", "Avery Lopez", "Sebastian Hill",
    "Ella Scott", "Jack Green", "Scarlett Adams", "Owen Baker",
    "Victoria Gonzalez", "Gabriel Nelson", "Grace Carter", "Carter Mitchell",
    "Zoey Perez", "Luke Roberts", "Hannah Evans", "Julian Phillips",
];

const getSimulatedBotRoster = (count) => {
    return Array.from({ length: Math.max(0, count) }, (_, idx) => {
        const name = BOT_NAMES[idx] || `Attendee ${idx + 1}`;
        return {
            user_id: `bot-${idx + 1}`,
            name,
            mic_on: idx % 3 === 0,
            video_on: false,
            role: "participant",
        };
    });
};

// Always-mounted audio element for a remote LiveKit audio track so audio
// continues playing even when the participant's camera/video tile is unmounted.
const RemoteAudioTrackPlayer = ({ track, peerId, sid }) => {
    const audioRef = useRef(null);

    useEffect(() => {
        const el = audioRef.current;
        if (!el || !track) return;
        track.attach(el);
        el.play?.().catch(() => { });
        return () => {
            track.detach(el);
        };
    }, [track]);

    return (
        <audio
            ref={audioRef}
            autoPlay
            playsInline
            data-peer-id={peerId}
            data-track-sid={sid}
        />
    );
};

const Meeting = () => {
    const [showHandRaise, setShowHandRaise] = useState(false);
    const [showParticipants, setShowParticipants] = useState(false);
    const [showAddParticipant, setShowAddParticipant] = useState(false);
    const [showParticipantsGrid, setShowParticipantsGrid] = useState(false);
    const [showMenuPage, setShowMenuPage] = useState(false);
    const [activeMenu, setActiveMenu] = useState("assistance");

    const [floatingReactions, setFloatingReactions] = useState([]);
    const [activeReactions, setActiveReactions] = useState({});

    const showReactionOnVideoCard = (id, emoji) => {
        setActiveReactions(prev => ({ ...prev, [id]: emoji }));
        setTimeout(() => {
            setActiveReactions(prev => {
                const next = { ...prev };
                if (next[id] === emoji) delete next[id];
                return next;
            });
        }, 3000);
    };

    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [recordingStopped, setRecordingStopped] = useState(false);

    const [searchParams] = useSearchParams();
    const hasLobbyMic = searchParams.has("mic");
    const lobbyMic = searchParams.get("mic") !== "false";
    const hasLobbyVideo = searchParams.has("video");
    const lobbyVideo = searchParams.get("video") !== "false";

    const [isMicOn, setIsMicOn] = useState(hasLobbyMic ? lobbyMic : true);
    const [isVideoOn, setIsVideoOn] = useState(hasLobbyVideo ? lobbyVideo : true);
    // ✅ Tracks every OTHER participant's mic state, keyed by user_id,
    // so each video box can show the real on/off icon instead of a hardcoded one.
    const [remoteMicStates, setRemoteMicStates] = useState({});
    const [remoteVideoStates, setRemoteVideoStates] = useState({});
    const [isHandRaised, setIsHandRaised] = useState(false);
    const [handRaisedUsers, setHandRaisedUsers] = useState({});
    const handRaiseMembers = Object.values(handRaisedUsers);
    const [liveHandRaiseCount, setLiveHandRaiseCount] = useState(0);
    const [handRaiseNotifications, setHandRaiseNotifications] = useState([]);
    const handRaiseTimers = useRef({});
    const participantWsRef = useRef(null);

    const [chatToasts, setChatToasts] = useState([]);

    const [unreadChatCount, setUnreadChatCount] = useState(0);
    const isChatOpenRef = useRef(false);
    const [activeSpeakers, setActiveSpeakers] = useState([]);
    const activeSpeakersRef = useRef([]);
    const lastLocalActiveAtRef = useRef(0);
    const [localConnectionQuality, setLocalConnectionQuality] = useState(null);
    const [captionsEnabled, setCaptionsEnabled] = useState(false);
    const [activeCaptions, setActiveCaptions] = useState([]);
    const [transcriptHistory, setTranscriptHistory] = useState([]);
    const captionTimersRef = useRef({});
    const upsertCaptionRef = useRef(null);

    const isChatOpen = showMenuPage && activeMenu === "chat";
    useEffect(() => {
        isChatOpenRef.current = isChatOpen;
    }, [isChatOpen]);

    const audioCtxRef = useRef(null);

    const getAudioContext = async () => {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
            audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === "suspended") {
            await audioCtxRef.current.resume().catch(() => { });
        }
        return audioCtxRef.current;
    };

    useEffect(() => {
        const unlockAudio = () => {
            getAudioContext();
            lkRoomRef.current?.startAudio?.().catch(() => { });
        };
        window.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });
        window.addEventListener("keydown", unlockAudio, { capture: true, passive: true });
        return () => {
            window.removeEventListener("pointerdown", unlockAudio, { capture: true });
            window.removeEventListener("keydown", unlockAudio, { capture: true });
        };
    }, []);

    const playBubbleSound = async () => {
        try {
            const audioCtx = await getAudioContext();
            if (!audioCtx) return;
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            // A quick downward frequency sweep creates a "bloop" or bubble sound
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.15);

            gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            oscillator.start();
            oscillator.stop(audioCtx.currentTime + 0.15);
        } catch (e) {
            console.warn("AudioContext not supported or blocked", e);
        }
    };

    const playHandRaiseSound = async () => {
        try {
            const audioCtx = await getAudioContext();
            if (!audioCtx) return;
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            // A pleasant ding (like a bell) for hand raise
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(500, audioCtx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(1000, audioCtx.currentTime + 0.1);

            gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            oscillator.start();
            oscillator.stop(audioCtx.currentTime + 0.5);
        } catch (e) {
            console.warn("AudioContext not supported or blocked", e);
        }
    };

    const handleNewChatMessage = (msg) => {
        // Don't show toast for messages we sent ourselves
        if (msg.user_id !== userId && msg.sender !== "You" && msg.sender !== displayName) {
            playBubbleSound();
            const id = Date.now().toString() + Math.random().toString();
            setChatToasts((prev) => [...prev, { ...msg, id }]);

            if (!isChatOpenRef.current) {
                setUnreadChatCount((prev) => prev + 1);
            }
            setTimeout(() => {
                setChatToasts((prev) => prev.filter((t) => t.id !== id));
            }, 5000);
        }
    };

    const navigate = useNavigate();
    const { company, letter, api_key, meeting_id } = useParams();
    const meetingId = meeting_id || "b40842cc-954a-4bc1-a9da-9036a03e7657";

    // Load real logged in user state
    const currentUser = getCurrentUser();
    const loggedInEmail = currentUser.email;
    const loggedInName = currentUser.name;

    const [userId, setUserId] = useState(loggedInEmail || (() => {
        if (typeof crypto !== "undefined" && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c =>
            (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16)
        );
    })());

    const [participantName, setParticipantName] = useState(loggedInName || searchParams.get("name") || "Guest");
    const displayName = participantName;
    const [userRole, setUserRole] = useState(searchParams.get("role") || "participant");
    const [meetingTitle, setMeetingTitle] = useState("Huddle");

    useEffect(() => {
        const fetchMeetingDetails = async () => {
            try {
                let response;
                if (company && api_key) {
                    response = await microserviceApi.get(
                        `/api/meeting/validate/${company}/${api_key}/${meetingId}/`
                    );
                } else {
                    response = await microserviceApi.get(
                        `/api/meeting/validate-lobby/${meetingId}/`
                    );
                }
                if (response.data && response.data.title) {
                    setMeetingTitle(response.data.title);
                }
            } catch (err) {
                console.error("Failed to fetch meeting details:", err);
            }
        };
        fetchMeetingDetails();
    }, [company, api_key, meetingId]);


    const API_URL = `${apiBaseUrl}/api/meetings`;

    const [livekitToken, setLivekitToken] = useState("");
    const [livekitUrl, setLivekitUrl] = useState("");
    const [backendWsUrl, setBackendWsUrl] = useState("");
    const [isTokenLoaded, setIsTokenLoaded] = useState(false);

    const initialUserIdRef = useRef(userId);
    const initialParticipantNameRef = useRef(participantName);
    const initialUserRoleRef = useRef(userRole);

    useEffect(() => {
        const fetchToken = async () => {
            try {
                const tokenResponse = await microserviceApi.post(`/api/meetings/token/`, {
                    meeting_id: meetingId,
                    user_id: initialUserIdRef.current,
                    name: initialParticipantNameRef.current,
                    role: initialUserRoleRef.current
                });
                if (tokenResponse.data) {
                    setLivekitToken(tokenResponse.data.token || "");
                    const sdkLkUrl = getSdkConfig().enabled ? getSdkConfig().livekitUrl : "";
                    const envUrl = import.meta.env.VITE_LIVEKIT_URL;
                    setLivekitUrl(sdkLkUrl || tokenResponse.data.url || envUrl || "");
                    if (tokenResponse.data.ws_url) {
                        setBackendWsUrl(tokenResponse.data.ws_url);
                    }
                    const returnedRole = tokenResponse.data.role;
                    if (returnedRole) {
                        setUserRole(returnedRole);
                    }
                    if (tokenResponse.data.identity) {
                        setUserId(tokenResponse.data.identity);
                    }
                    if (tokenResponse.data.name) {
                        setParticipantName(tokenResponse.data.name);
                    }
                }
            } catch (e) {
                console.warn("Failed to fetch LiveKit token from backend:", e);
            } finally {
                setIsTokenLoaded(true);
            }
        };
        fetchToken();
    }, [meetingId]);

    const [roomParticipants] = useState([
        { userId, name: displayName, isSelf: true },
    ]);
    const roomParticipantsRef = useRef([]);

    useEffect(() => {
        roomParticipantsRef.current = roomParticipants.map((p) =>
            p.isSelf ? { ...p, userId, name: displayName } : p
        );
    }, [roomParticipants, userId, displayName]);

    // Camera/Mic and LiveKit refs
    const localVideoRef = useRef(null);
    const localStreamRef = useRef(null);
    const lkRoomRef = useRef(null);

    const [roomPeers, setRoomPeers] = useState({});
    const [remoteStreams, setRemoteStreams] = useState([]);
    const [remoteAudioTracks, setRemoteAudioTracks] = useState([]);
    const [liveParticipants, setLiveParticipants] = useState([]);
    // Simulated bots state (commented out for production / non-test runs)
    // const [simulatedBots, setSimulatedBots] = useState(() => getSimulatedBotRoster(3));
    const [simulatedBots, setSimulatedBots] = useState([]);

    // Pinning state (pin to self desk or pin for everyone)
    const [pinnedId, setPinnedId] = useState(null);
    const [pinnedScope, setPinnedScope] = useState("self"); // "self" | "everyone"

    // Adjust View (Google Meet style layout modal)
    const [isAdjustViewOpen, setIsAdjustViewOpen] = useState(false);
    const [layoutMode, setLayoutMode] = useState("auto"); // "auto" | "tiled" | "spotlight" | "sidebar"
    const [maxTiles, setMaxTiles] = useState(8); // Default 8 tiles (2 rows x 4 cols) for laptop screens
    const [hideNonVideo, setHideNonVideo] = useState(false);

    const isAdmin = userRole === "host" || userRole === "admin" || userRole === "creator" || Boolean(searchParams.get("role")?.match(/host|admin|creator/i));

    const handlePinParticipant = (targetId, scope = "self") => {
        setPinnedId(targetId);
        setPinnedScope(scope);
        if (scope === "everyone") {
            if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
                participantWsRef.current.send(
                    JSON.stringify({
                        type: "pin_update",
                        pinned_id: targetId,
                        scope: "everyone",
                        meeting_id: meetingId,
                    })
                );
            }
            toast.success("Pinned for everyone in meeting");
        } else {
            toast.success("Pinned to your desk");
        }
    };

    const handleUnpin = () => {
        const wasEveryone = pinnedScope === "everyone";
        setPinnedId(null);
        setPinnedScope("self");
        if (wasEveryone && isAdmin) {
            if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
                participantWsRef.current.send(
                    JSON.stringify({
                        type: "pin_update",
                        pinned_id: null,
                        scope: "everyone",
                        meeting_id: meetingId,
                    })
                );
            }
        }
        toast.success("Unpinned");
    };

    const handleMuteParticipant = (targetUserId, targetName) => {
        if (typeof targetUserId === "string" && targetUserId.startsWith("bot-")) {
            setSimulatedBots((prev) =>
                prev.map((b) => (b.user_id === targetUserId ? { ...b, mic_on: false } : b))
            );
            toast.success(`Muted ${targetName || "bot"}`);
            return;
        }

        setRemoteMicStates((prev) => ({ ...prev, [targetUserId]: false }));

        if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
            participantWsRef.current.send(
                JSON.stringify({
                    type: "moderation",
                    action: "mute",
                    target_identity: targetUserId,
                    sender_identity: userId,
                    meeting_id: meetingId,
                })
            );
        }

        let audioTrackSid;
        if (lkRoomRef.current) {
            const remoteParticipant = Array.from(lkRoomRef.current.remoteParticipants.values()).find(
                (p) => String(p.identity) === String(targetUserId)
            );
            if (remoteParticipant) {
                const audioPub = Array.from(remoteParticipant.audioTrackPublications.values())[0];
                audioTrackSid = audioPub?.trackSid;
            }
        }

        if (audioTrackSid) {
            try {
                microserviceApi.post(`/api/meetings/moderate/`, {
                    meeting_id: meetingId,
                    action: "mute",
                    target_identity: targetUserId,
                    track_sid: audioTrackSid,
                }).catch(() => { });
            } catch {
                // Ignore synchronous dispatch errors
            }
        }

        toast.success(`Muted ${targetName || "participant"}`);
    };

    const handleMuteAll = () => {
        setSimulatedBots((prev) => prev.map((b) => ({ ...b, mic_on: false })));
        setRemoteMicStates((prev) => {
            const next = { ...prev };
            (allLiveParticipants || []).forEach((p) => {
                if (p.user_id !== userId) next[p.user_id] = false;
            });
            return next;
        });

        if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
            participantWsRef.current.send(
                JSON.stringify({
                    type: "moderation",
                    action: "mute_all",
                    sender_identity: userId,
                    meeting_id: meetingId,
                })
            );
        }
        toast.success("Muted all participants");
    };

    const handleLowerHand = (targetUserId, targetName) => {
        if (!targetUserId) return;

        setHandRaisedUsers((prev) => {
            const next = { ...prev };
            delete next[targetUserId];
            return next;
        });
        setHandRaiseNotifications((prev) => prev.filter((n) => n.uid !== targetUserId));
        if (handRaiseTimers.current[targetUserId]) {
            clearTimeout(handRaiseTimers.current[targetUserId]);
            delete handRaiseTimers.current[targetUserId];
        }

        if (
            !(typeof targetUserId === "string" && targetUserId.startsWith("bot-")) &&
            participantWsRef.current &&
            participantWsRef.current.readyState === WebSocket.OPEN
        ) {
            participantWsRef.current.send(
                JSON.stringify({
                    type: "hand_raise",
                    user_id: targetUserId,
                    user_name: targetName || "",
                    is_raised: false,
                })
            );
        }

        toast.success(`Lowered ${targetName || "participant"}'s hand`);
    };

    const broadcastBotCount = (targetCount) => {
        try {
            localStorage.setItem(`huddle_simulated_bots_${meetingId}`, String(targetCount));
        } catch {
            // Ignore storage errors
        }

        if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
            participantWsRef.current.send(
                JSON.stringify({
                    type: "bot_sync",
                    bot_count: targetCount,
                    meeting_id: meetingId,
                })
            );
        }
    };

    const handleAddSimulatedBot = (countToAdd = 1) => {
        const currentCount = simulatedBots.length;
        const targetCount = currentCount + countToAdd;
        setSimulatedBots(getSimulatedBotRoster(targetCount));
        broadcastBotCount(targetCount);
        toast.success(`Simulation: ${targetCount} bot participant${targetCount > 1 ? "s" : ""} in meeting`, {
            id: "simulation-bot-toast",
        });
    };

    const handleSetSimulatedBotCount = (total) => {
        const target = Math.max(0, total);
        setSimulatedBots(getSimulatedBotRoster(target));
        broadcastBotCount(target);
        if (target === 0) {
            toast.success("Simulation bots cleared", { id: "simulation-bot-toast" });
        } else {
            toast.success(`Simulation: ${target} bot participant${target > 1 ? "s" : ""} in meeting`, {
                id: "simulation-bot-toast",
            });
        }
    };

    const handleClearSimulatedBots = () => {
        setSimulatedBots([]);
        broadcastBotCount(0);
        toast.success("Simulation bots cleared", { id: "simulation-bot-toast" });
    };

    // Cross-tab bot synchronization on same machine
    useEffect(() => {
        const handleStorageChange = (e) => {
            if (e.key === `huddle_simulated_bots_${meetingId}`) {
                const count = parseInt(e.newValue || "0", 10);
                setSimulatedBots(getSimulatedBotRoster(count));
            }
        };
        window.addEventListener("storage", handleStorageChange);
        return () => window.removeEventListener("storage", handleStorageChange);
    }, [meetingId]);

    // Cycle simulated active speakers so the blue speaking ring is visible
    useEffect(() => {
        if (simulatedBots.length === 0) return;
        const interval = setInterval(() => {
            const speakingCandidates = simulatedBots.filter((b) => b.mic_on);
            if (speakingCandidates.length === 0) return;
            // 75% chance someone speaks, 25% chance pause
            if (Math.random() < 0.75) {
                const randomBot = speakingCandidates[Math.floor(Math.random() * speakingCandidates.length)];
                setActiveSpeakers([randomBot.user_id]);
            } else {
                setActiveSpeakers([]);
            }
        }, 3200);

        return () => clearInterval(interval);
    }, [simulatedBots]);

    const allLiveParticipants = (() => {
        const map = new Map();
        liveParticipants.forEach((p) => map.set(p.user_id, p));
        simulatedBots.forEach((b) => {
            if (!map.has(b.user_id)) {
                map.set(b.user_id, b);
            }
        });
        return Array.from(map.values());
    })();

    const remoteStreamsRef = useRef({}); // { participantIdentity: MediaStream }

    const updateRemoteParticipantStream = (participant) => {
        const identity = participant.identity;

        let stream = remoteStreamsRef.current[identity];
        if (!stream) {
            stream = new MediaStream();
            remoteStreamsRef.current[identity] = stream;
        }

        const tracks = [];
        participant.trackPublications.forEach(pub => {
            if (
                pub.kind === Track.Kind.Video &&
                pub.source !== Track.Source.ScreenShare &&
                pub.track &&
                pub.track.mediaStreamTrack
            ) {
                tracks.push(pub.track.mediaStreamTrack);
            }
        });

        const currentTracks = stream.getTracks();
        currentTracks.forEach(t => {
            if (!tracks.includes(t)) {
                stream.removeTrack(t);
            }
        });
        tracks.forEach(t => {
            if (!currentTracks.includes(t)) {
                stream.addTrack(t);
            }
        });

        if (stream.getTracks().length === 0) {
            delete remoteStreamsRef.current[identity];
            setRemoteStreams(prev => prev.filter(item => item.peerId !== identity));
            setRoomPeers(prev => {
                const next = { ...prev };
                delete next[identity];
                return next;
            });
        } else {
            setRemoteStreams(prev => {
                const exists = prev.some(item => item.peerId === identity);
                if (exists) {
                    return prev.map(item => item.peerId === identity ? { peerId: identity, stream } : item);
                }
                return [...prev, { peerId: identity, stream }];
            });
            setRoomPeers(prev => {
                if (!prev[identity]) {
                    const cleanName = participant.name || `Guest ${identity.slice(-4)}`;
                    return { ...prev, [identity]: { name: cleanName, user_id: identity } };
                }
                return prev;
            });
        }
    };

    // LiveKit SFU setup and event routing
    const upsertCaption = ({ senderId, senderName, text, isFinal, timestamp }) => {
        const cleanText = (text || "").trim();
        if (!cleanText) return;
        const cleanSender = (senderName || "Participant").replace(/_[a-zA-Z0-9]{5}$/, "");

        setActiveCaptions(prev => {
            const idx = prev.findIndex(c => c.senderId === senderId && !c.isFinal);
            const entry = {
                id: `${senderId}-${timestamp}`,
                senderId,
                sender: cleanSender,
                text: cleanText,
                isFinal,
                timestamp,
            };
            const next = idx >= 0
                ? prev.map((c, i) => (i === idx ? entry : c))
                : [...prev.filter(c => c.senderId !== senderId), entry];
            return next.slice(-2);
        });

        if (captionTimersRef.current[senderId]) {
            clearTimeout(captionTimersRef.current[senderId]);
        }
        if (isFinal) {
            setTranscriptHistory(prev => {
                const last = prev[prev.length - 1];
                if (
                    last &&
                    last.senderId === senderId &&
                    last.text.trim().toLowerCase() === cleanText.toLowerCase() &&
                    Math.abs((timestamp || 0) - (last.timestamp || 0)) < 5000
                ) {
                    return prev;
                }
                return [
                    ...prev.slice(-199),
                    {
                        id: `${senderId}-${timestamp}-${Math.random().toString(36).slice(2, 6)}`,
                        senderId,
                        sender: cleanSender,
                        text: cleanText,
                        timestamp,
                    },
                ];
            });
        }
        captionTimersRef.current[senderId] = setTimeout(() => {
            setActiveCaptions(prev => prev.filter(c => c.senderId !== senderId));
            delete captionTimersRef.current[senderId];
        }, isFinal ? 4500 : 5000);
    };
    useEffect(() => {
        upsertCaptionRef.current = upsertCaption;
    });

    const handleLocalTranscript = ({ text, isFinal }) => {
        const now = Date.now();
        const localIdentity = lkRoomRef.current?.localParticipant?.identity;
        const speakers = activeSpeakersRef.current;
        const isLocalSpeaking =
            speakers.includes(userId) || (localIdentity && speakers.includes(localIdentity));
        const hasRemoteSpeaker = speakers.some(
            (id) => id !== userId && id !== localIdentity
        );

        // Suppress local recognition when a remote participant is actively speaking
        // and the local mic has not been active recently (prevents speaker bleed).
        if (hasRemoteSpeaker && !isLocalSpeaking && now - lastLocalActiveAtRef.current > 1500) {
            return;
        }

        upsertCaption({
            senderId: userId,
            senderName: `${displayName || "You"} (You)`,
            text,
            isFinal,
            timestamp: now,
        });

        if (lkRoomRef.current && lkRoomRef.current.state === "connected") {
            const payload = JSON.stringify({
                type: "caption",
                userId,
                sender: displayName || participantName || "Participant",
                text,
                isFinal,
                timestamp: now,
            });
            const encoded = new TextEncoder().encode(payload);
            lkRoomRef.current.localParticipant.publishData(encoded, { reliable: isFinal });
        }

        if (isFinal && meetingId) {
            microserviceApi
                .post(`/api/transcript/${meetingId}/`, {
                    sender_id: userId,
                    sender: displayName || participantName || "Participant",
                    text,
                    timestamp: now,
                })
                .catch(() => { });
        }
    };

    const { isSupported: captionsSupported, error: captionError } = useLiveCaptions({
        enabled: true,
        isMicOn,
        onTranscript: handleLocalTranscript,
    });

    useEffect(() => {
        if (!captionsEnabled) return;
        if (captionError === "not-allowed" || captionError === "service-not-allowed") {
            toast.error("Speech recognition permission was blocked by your browser.");
        } else if (captionError === "network") {
            toast.error("Local speech recognition is blocked by this browser (Brave disables Web Speech API by default). Use Chrome or Edge for your own captions.");
        }
    }, [captionsEnabled, captionError]);

    const toggleCaptions = () => {
        const next = !captionsEnabled;
        setCaptionsEnabled(next);
        if (next && !captionsSupported) {
            toast("Your browser doesn't support local speech recognition; you'll still see captions from others.");
        }
    };

    const handleReaction = (emoji) => {
        if (!lkRoomRef.current) return;
        const payload = JSON.stringify({ type: "reaction", emoji, sender: participantName });
        const encoded = new TextEncoder().encode(payload);
        lkRoomRef.current.localParticipant.publishData(encoded, { reliable: true });

        // Add locally
        addFloatingReaction(emoji, participantName);
        showReactionOnVideoCard(userId, emoji);
    };

    const addFloatingReaction = (emoji) => {
        const nowId = Date.now() + Math.random();
        const drops = [
            {
                id: nowId,
                emoji,
                left: 50,
                duration: 0.72,
                delay: 0,
                size: 92,
                animClass: 'animate-hero-pop-burst',
                extraStyle: {},
            },
        ];

        const numTiny = 48;
        for (let i = 0; i < numTiny; i++) {
            const spreadRatio = numTiny > 1 ? i / (numTiny - 1) : 0.5;
            const burstX = ((spreadRatio - 0.5) * 90 + (Math.random() * 14 - 7)).toFixed(1);
            const burstY = (-62 - Math.random() * 14).toFixed(1);
            const burstRot = (Math.random() * 64 - 32).toFixed(0);

            drops.push({
                id: nowId + i + 1,
                emoji,
                left: 50,
                duration: 5.0 + Math.random() * 0.4,
                delay: 0.42 + Math.random() * 0.25,
                size: 18 + Math.random() * 20,
                animClass: 'animate-burst-up',
                extraStyle: {
                    "--burst-x": `${burstX}vw`,
                    "--burst-y": `${burstY}vh`,
                    "--burst-rot": `${burstRot}deg`,
                },
            });
        }

        setFloatingReactions(prev => [...prev, ...drops]);

        setTimeout(() => {
            setFloatingReactions(prev => prev.filter(r => !drops.some(d => d.id === r.id)));
        }, 6200);
    };

    const [isLocalScreenSharing, setIsLocalScreenSharing] = useState(false);
    const [isAnotherUserSharing, setIsAnotherUserSharing] = useState(false);
    const [sharerLabel, setSharerLabel] = useState("");
    const [screenStream, setScreenStream] = useState(null);
    const [screenSharer, setScreenSharer] = useState(null);

    const updateParticipantState = async (mic, video, hand) => {
        if (!meetingId || !userId) return;
        try {
            await microserviceApi.post(
                `${API_URL}/participant/update/`,
                {
                    user_id: userId,
                    meeting_id: meetingId,
                    username: displayName,
                    mic_on: mic,
                    video_on: video,
                    hand_raised: hand,
                }
            );
        } catch (error) {
            console.warn("updateParticipantState failed:", error?.message);
        }
    };

    const fetchParticipantState = async () => {
        try {
            const response = await microserviceApi.get(
                `${API_URL}/participant/${meetingId}/${userId}/`
            );
            const data = response.data.data;
            if (data) {
                const resolvedMic = hasLobbyMic ? lobbyMic : data.mic_on;
                const resolvedVideo = hasLobbyVideo ? lobbyVideo : data.video_on;
                setIsMicOn(resolvedMic);
                setIsVideoOn(resolvedVideo);
                setIsHandRaised(false);
                updateParticipantState(resolvedMic, resolvedVideo, false);
                return { ...data, mic_on: resolvedMic, video_on: resolvedVideo };
            }
        } catch (error) {
            if (error.response && error.response.status === 404) {
                console.log("New participant! Initializing local UI with default states.");
                const resolvedMic = hasLobbyMic ? lobbyMic : true;
                const resolvedVideo = hasLobbyVideo ? lobbyVideo : true;
                updateParticipantState(resolvedMic, resolvedVideo, false);
                return { mic_on: resolvedMic, video_on: resolvedVideo };
            } else {
                console.error("Failed to fetch participant state:", error);
            }
        }
        return {
            mic_on: hasLobbyMic ? lobbyMic : true,
            video_on: hasLobbyVideo ? lobbyVideo : true,
        };
    };

    const fetchParticipantStateRef = useRef(fetchParticipantState);
    const toggleMicRef = useRef(null);
    const showHandRaiseGhostRef = useRef(null);
    const isMicOnRef = useRef(isMicOn);
    const isVideoOnRef = useRef(isVideoOn);
    const isHandRaisedRef = useRef(isHandRaised);
    useEffect(() => {
        fetchParticipantStateRef.current = fetchParticipantState;
        isMicOnRef.current = isMicOn;
        isVideoOnRef.current = isVideoOn;
        isHandRaisedRef.current = isHandRaised;
        toggleMicRef.current = toggleMic;
    });

    useEffect(() => {
        if (!isTokenLoaded) return;

        let active = true;
        const room = new Room({
            adaptiveStream: true,
            dynacast: true,
            publishDefaults: {
                videoSimulcastLayers: [VideoPresets.h1080, VideoPresets.h720, VideoPresets.h360],
                videoEncoding: {
                    maxBitrate: 3000000,
                    maxFramerate: 30,
                },
            },
        });
        lkRoomRef.current = room;

        const connectRoom = async () => {
            try {
                // Fetch the initial state first to avoid state closure mismatch
                let initialMic = hasLobbyMic ? lobbyMic : true;
                let initialVideo = hasLobbyVideo ? lobbyVideo : true;
                try {
                    const initialState = await fetchParticipantStateRef.current();
                    initialMic = initialState.mic_on;
                    initialVideo = initialState.video_on;
                } catch (e) {
                    console.warn("Failed to fetch initial participant state:", e);
                }

                if (!active) return;

                if (livekitUrl && livekitToken) {
                    try {
                        // 3. Register listeners
                        const syncMediaState = (publication, participant) => {
                            if (publication.kind === "audio") {
                                setRemoteMicStates(prev => ({
                                    ...prev,
                                    [participant.identity]: !publication.isMuted
                                }));
                            } else if (publication.kind === "video") {
                                setRemoteVideoStates(prev => ({
                                    ...prev,
                                    [participant.identity]: !publication.isMuted
                                }));
                            }
                        };

                        room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
                            if (track.kind === Track.Kind.Audio) {
                                const sid = publication.trackSid || track.sid || `${participant.identity}-${track.source}`;
                                setRemoteAudioTracks(prev => {
                                    const filtered = prev.filter(item => item.sid !== sid);
                                    return [...filtered, { sid, peerId: participant.identity, track }];
                                });
                                syncMediaState(publication, participant);
                            } else if (track.source === Track.Source.ScreenShare) {
                                const stream = new MediaStream([track.mediaStreamTrack]);
                                setScreenStream(stream);
                                setIsAnotherUserSharing(true);
                                const presenterName = participant.name || participant.identity;
                                setScreenSharer({
                                    user_id: participant.identity,
                                    name: presenterName
                                });
                                setSharerLabel(presenterName);
                            } else {
                                updateRemoteParticipantStream(participant);
                                syncMediaState(publication, participant);
                            }
                        });
                        room.on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
                            if (track.kind === Track.Kind.Audio) {
                                const sid = publication.trackSid || track.sid || `${participant.identity}-${track.source}`;
                                setRemoteAudioTracks(prev => prev.filter(item => item.sid !== sid && item.track !== track));
                            } else if (track.source === Track.Source.ScreenShare) {
                                setScreenStream(null);
                                setIsAnotherUserSharing(false);
                                setScreenSharer(null);
                                setSharerLabel("");
                            } else {
                                updateRemoteParticipantStream(participant);
                            }
                        });
                        room.on(RoomEvent.TrackMuted, (publication, participant) => {
                            syncMediaState(publication, participant);
                        });
                        room.on(RoomEvent.TrackUnmuted, (publication, participant) => {
                            syncMediaState(publication, participant);
                        });
                        room.on(RoomEvent.ParticipantConnected, (participant) => {
                            updateRemoteParticipantStream(participant);
                        });
                        room.on(RoomEvent.ParticipantDisconnected, (participant) => {
                            delete remoteStreamsRef.current[participant.identity];
                            setRemoteStreams(prev => prev.filter(item => item.peerId !== participant.identity));
                            setRemoteAudioTracks(prev => prev.filter(item => item.peerId !== participant.identity));
                            setRoomPeers(prev => {
                                const next = { ...prev };
                                delete next[participant.identity];
                                return next;
                            });
                            setRemoteMicStates(prev => {
                                const next = { ...prev };
                                delete next[participant.identity];
                                return next;
                            });
                            setRemoteVideoStates(prev => {
                                const next = { ...prev };
                                delete next[participant.identity];
                                return next;
                            });
                        });
                        room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
                            const ids = speakers.map(s => s.identity);
                            activeSpeakersRef.current = ids;
                            const localIdentity = room.localParticipant?.identity;
                            if (ids.includes(userId) || (localIdentity && ids.includes(localIdentity))) {
                                lastLocalActiveAtRef.current = Date.now();
                            }
                            setActiveSpeakers(ids);
                        });
                        room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
                            if (participant === room.localParticipant) {
                                setLocalConnectionQuality(quality);
                            }
                        });
                        room.on(RoomEvent.DataReceived, (payload, participant) => {
                            try {
                                const strData = new TextDecoder().decode(payload);
                                const data = JSON.parse(strData);
                                if (data.type === "reaction") {
                                    addFloatingReaction(data.emoji, participant?.name || data.sender);
                                    if (participant) {
                                        showReactionOnVideoCard(participant.identity, data.emoji);
                                    }
                                } else if (data.type === "caption" && data.text) {
                                    upsertCaptionRef.current?.({
                                        senderId: participant?.identity || data.userId || "remote",
                                        senderName: participant?.name || data.sender || "Participant",
                                        text: data.text,
                                        isFinal: Boolean(data.isFinal),
                                        timestamp: data.timestamp || Date.now(),
                                    });
                                }
                            } catch {
                                // Ignore malformed data channel packets
                            }
                        });

                        // 2. Connect to LiveKit SFU Server
                        await room.connect(livekitUrl, livekitToken);
                        if (!active || room.state !== "connected") {
                            room.disconnect().catch(() => { });
                            return;
                        }
                        room.startAudio?.().catch(() => { });
                        console.log("LiveKit Room Connected:", room.name);

                        // 4. Publish local audio/video tracks
                        try {
                            await room.localParticipant.setMicrophoneEnabled(initialMic);
                        } catch (err) {
                            console.warn("Could not enable microphone:", err);
                            setIsMicOn(false);
                            toast.error("Microphone in use by another application.");
                        }

                        if (!active || room.state !== "connected") return;

                        try {
                            await room.localParticipant.setCameraEnabled(initialVideo);
                        } catch (err) {
                            console.warn("Could not enable camera:", err);
                            setIsVideoOn(false);
                            toast.error("Camera in use by another application.");
                        }

                        if (!active || room.state !== "connected") return;

                        // Construct local MediaStream for UI video tag
                        const localStream = new MediaStream();

                        for (const pub of room.localParticipant.videoTrackPublications.values()) {
                            if (pub.track?.mediaStreamTrack) {
                                localStream.addTrack(pub.track.mediaStreamTrack);
                            }
                        }
                        for (const pub of room.localParticipant.audioTrackPublications.values()) {
                            if (pub.track?.mediaStreamTrack) {
                                localStream.addTrack(pub.track.mediaStreamTrack);
                            }
                        }

                        localStreamRef.current = localStream;
                        if (localVideoRef.current) {
                            localVideoRef.current.srcObject = localStream;
                        }

                        return; // Successfully connected to LiveKit!
                    } catch (lkErr) {
                        console.error("LiveKit connection attempt failed:", lkErr);
                        toast.error("Failed to connect to LiveKit SFU server.");
                    }
                } else {
                    toast.error("No LiveKit URL or token provided.");
                }
            } catch (err) {
                console.error("Critical failure during connectRoom:", err);
                toast.error("Failed to join meeting room.");
            }
        };

        connectRoom();

        return () => {
            active = false;
            room.disconnect();
            if (lkRoomRef.current === room) {
                lkRoomRef.current = null;
            }
        };
    }, [isTokenLoaded, livekitToken, livekitUrl]);

    // ── Participant WebSocket ──
    useEffect(() => {
        if (!meetingId || !isTokenLoaded) return;

        let socket = null;
        let reconnectTimeout = null;
        let retryCount = 0;
        const maxRetries = 10;
        let isUnmounted = false;
        let toastId = null;

        const connect = () => {
            if (isUnmounted) return;
            const wsUrl = `${getWsBaseUrl(backendWsUrl)}/ws/participants/${meetingId}/`;
            socket = new WebSocket(wsUrl);
            participantWsRef.current = socket;

            socket.onopen = () => {
                if (isUnmounted) {
                    socket.close();
                    return;
                }
                console.log("[ParticipantWS] Connected:", wsUrl);
                retryCount = 0;
                if (toastId) {
                    toast.success("Reconnected to meeting!", { id: toastId });
                    toastId = null;
                }
                socket.send(JSON.stringify({
                    type: "participant_join",
                    name: participantName,
                    user_id: userId
                }));

                try {
                    const storedBots = localStorage.getItem(`huddle_simulated_bots_${meetingId}`);
                    if (storedBots !== null) {
                        socket.send(JSON.stringify({
                            type: "bot_sync",
                            bot_count: parseInt(storedBots, 10),
                            meeting_id: meetingId
                        }));
                    }
                } catch {
                    // Ignore storage read errors
                }
            };

            socket.onmessage = (event) => {
                if (isUnmounted) return;
                try {
                    const msg = JSON.parse(event.data);
                    const data = msg;

                    if (data.type === "bot_sync" && data.bot_count !== undefined) {
                        const count = parseInt(data.bot_count, 10);
                        setSimulatedBots(getSimulatedBotRoster(count));
                        try {
                            localStorage.setItem(`huddle_simulated_bots_${meetingId}`, String(count));
                        } catch {
                            // Ignore storage read errors
                        }
                        return;
                    }

                    if (data.type === "pin_update") {
                        if (data.scope === "everyone") {
                            setPinnedId(data.pinned_id);
                            setPinnedScope("everyone");
                            if (data.pinned_id) {
                                toast("Host pinned a participant for everyone");
                            }
                        }
                        return;
                    }

                    if (data.event === "moderation" || data.type === "moderation") {
                        if (data.action === "mute" && data.target_identity != null && String(data.target_identity) === String(userId)) {
                            toast.error("You have been muted by the host.");
                            if (isMicOnRef.current && toggleMicRef.current) {
                                toggleMicRef.current();
                            }
                            return;
                        } else if (
                            data.action === "mute_all" &&
                            String(data.sender_identity) !== String(userId) &&
                            String(data.target_identity) !== String(userId)
                        ) {
                            toast.error("All participants have been muted by the host.");
                            if (isMicOnRef.current && toggleMicRef.current) {
                                toggleMicRef.current();
                            }
                            return;
                        }
                    }

                    if (data.event === "moderation") {
                        if (data.action === "kick" && data.target_identity === userId) {
                            toast.error("You have been kicked from the meeting by the host.");
                            setTimeout(() => {
                                navigate("/thank-you", {
                                    state: {
                                        company,
                                        letter,
                                        api_key,
                                        meetingId: meetingId,
                                        role: userRole,
                                        name: participantName
                                    }
                                });
                            }, 1500);
                        } else if (data.action === "end_meeting") {
                            toast.error("The meeting has been ended by the host.");
                            setTimeout(() => {
                                navigate("/thank-you", {
                                    state: {
                                        company,
                                        letter,
                                        api_key,
                                        meetingId: meetingId,
                                        role: userRole,
                                        name: participantName
                                    }
                                });
                            }, 1500);
                        }
                        return;
                    }

                    if (
                        data.type === "hand_count_init" ||
                        data.type === "hand_count_update"
                    ) {
                        setLiveHandRaiseCount(data.count || 0);
                        return;
                    }

                    if (data.type === "hand_raise") {
                        setHandRaisedUsers((prev) => {
                            const next = { ...prev };
                            if (data.is_raised) {
                                const name = data.user_name || `Guest ${data.user_id.slice(-4)}`;
                                next[data.user_id] = name;
                                if (data.user_id !== userId && showHandRaiseGhostRef.current) {
                                    showHandRaiseGhostRef.current(data.user_id, name);
                                }
                            } else {
                                delete next[data.user_id];
                                setHandRaiseNotifications((prev) => prev.filter((n) => n.uid !== data.user_id));
                                if (handRaiseTimers.current[data.user_id]) {
                                    clearTimeout(handRaiseTimers.current[data.user_id]);
                                    delete handRaiseTimers.current[data.user_id];
                                }
                                if (String(data.user_id) === String(userId) && isHandRaisedRef.current) {
                                    setIsHandRaised(false);
                                    toast("Your hand was lowered by the host.");
                                    updateParticipantState(isMicOnRef.current, isVideoOnRef.current, false);
                                }
                            }
                            return next;
                        });
                        return;
                    }

                    if (msg.event === "countUpdate" && typeof msg.count === "number") {
                        setLiveHandRaiseCount(msg.count);
                    } else if (msg.event === "state_changed" && msg.user_id && msg.user_id !== userId) {
                        if (msg.mic_on !== undefined) {
                            setRemoteMicStates((prev) => ({
                                ...prev,
                                [msg.user_id]: msg.mic_on
                            }));
                        }
                        setHandRaisedUsers((prev) => {
                            const next = { ...prev };
                            if (msg.hand_raised) {
                                const name = msg.username || `Guest ${msg.user_id.slice(-4)}`;
                                next[msg.user_id] = name;
                                showHandRaiseGhostRef.current?.(msg.user_id, name);
                            } else {
                                delete next[msg.user_id];
                            }
                            return next;
                        });
                    }

                    if (msg.type === "presence_event") {
                        if (msg.user_id === userId) return; // Ignore own presence events
                        const presenceName = msg.name || "Someone";
                        const isJoin = msg.event === "joined";
                        const presenceUid = `presence-${msg.user_id}-${msg.event}`;

                        setHandRaiseNotifications((prev) => {
                            // Check if a badge for this user & event is already active to prevent duplicates
                            if (prev.some((n) => n.uid === presenceUid)) return prev;
                            return [
                                ...prev.filter((n) => !n.uid?.startsWith(`presence-${msg.user_id}`)),
                                {
                                    id: presenceUid,
                                    uid: presenceUid,
                                    name: presenceName,
                                    isPresence: true,
                                    presenceType: isJoin ? "joined" : "left",
                                },
                            ];
                        });
                        setTimeout(() => {
                            setHandRaiseNotifications((prev) => prev.filter((n) => n.id !== presenceUid));
                        }, 4000);
                        return;
                    }

                    if (msg.type === "participant_list") {
                        console.log(
                            "PARTICIPANT LIST RECEIVED",
                            participantName,
                            msg.participants.length,
                            msg.participants
                        );
                        setLiveParticipants(msg.participants);
                        setRoomPeers((prevPeers) => {
                            const next = { ...prevPeers };
                            const liveWsIds = msg.participants.map(p => p.id);
                            msg.participants.forEach((p) => {
                                if (!next[p.id]) {
                                    next[p.id] = { name: p.name, isWs: true };
                                }
                            });
                            Object.keys(next).forEach((key) => {
                                if (next[key].isWs && !liveWsIds.includes(key)) {
                                    delete next[key];
                                }
                            });
                            return next;
                        });
                    }

                } catch (err) {
                    console.error("[ParticipantWS] parse error", err);
                }
            };

            socket.onerror = (err) => {
                console.warn("[ParticipantWS] error", err);
            };

            socket.onclose = (event) => {
                if (isUnmounted) return;
                console.log("[ParticipantWS] closed:", event.code, event.reason);
                participantWsRef.current = null;

                if (retryCount < maxRetries) {
                    retryCount++;
                    const backoffTime = Math.min(1000 * Math.pow(2, retryCount), 10000);
                    console.log(`[ParticipantWS] Retrying connection in ${backoffTime}ms (Attempt ${retryCount}/${maxRetries})`);
                    if (!toastId) {
                        toastId = toast.loading("Connection lost. Reconnecting...", { id: "ws-reconnect-part" });
                    }
                    reconnectTimeout = setTimeout(connect, backoffTime);
                } else {
                    if (toastId) {
                        toast.error("Failed to connect to meeting. Please refresh the page.", { id: toastId });
                    } else {
                        toast.error("Failed to connect to meeting. Please refresh the page.");
                    }
                }
            };
        };

        connect();

        return () => {
            isUnmounted = true;
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
            if (socket) {
                if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
                    socket.close();
                }
            }
            participantWsRef.current = null;
            if (toastId) toast.dismiss(toastId);
        };
    }, [meetingId, participantName, userId, isTokenLoaded, api_key, company, letter, navigate, userRole]);

    const formatTime = (time) => {
        const minutes = Math.floor(time / 60);
        const seconds = time % 60;
        return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    };

    useEffect(() => {
        let interval;
        if (isRecording) {
            interval = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [isRecording]);

    useEffect(() => {
        let active = true;
        const loadParticipants = async () => {
            try {
                const response = await microserviceApi.get(`${API_URL}/participants/${meetingId}/`);
                const participantsList = response.data.data || [];
                const initialHandRaised = {};
                participantsList.forEach((p) => {
                    if (p.hand_raised) {
                        initialHandRaised[p.user_id] = p.username || `Guest ${p.user_id.slice(-4)}`;
                    }
                });
                if (active) setHandRaisedUsers(initialHandRaised);
            } catch (error) {
                console.error("Failed to fetch all participants:", error);
            }
        };
        loadParticipants();
        return () => { active = false; };
    }, [meetingId, API_URL]);

    const toggleMic = async () => {
        const newMicState = !isMicOn;
        setIsMicOn(newMicState);
        if (lkRoomRef.current && lkRoomRef.current.state === "connected") {
            try {
                await lkRoomRef.current.localParticipant.setMicrophoneEnabled(newMicState);
            } catch (err) {
                console.warn("Failed to toggle mic:", err);
                setIsMicOn(!newMicState);
                toast.error("Microphone in use by another application.");
                return;
            }
        }
        if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach(t => t.enabled = newMicState);
        }
        updateParticipantState(newMicState, isVideoOn, isHandRaised);
    };

    const toggleVideo = async () => {
        const newVideoState = !isVideoOn;
        setIsVideoOn(newVideoState);
        if (lkRoomRef.current && lkRoomRef.current.state === "connected") {
            try {
                await lkRoomRef.current.localParticipant.setCameraEnabled(newVideoState);
            } catch (err) {
                console.warn("Failed to toggle camera:", err);
                setIsVideoOn(!newVideoState);
                toast.error("Camera in use by another application.");
                return;
            }
            setTimeout(() => {
                const room = lkRoomRef.current;
                if (!room) return;
                const videoTrack = room.localParticipant.videoTrackPublications.values().next().value?.track?.mediaStreamTrack;
                const localStream = localStreamRef.current || new MediaStream();
                localStream.getVideoTracks().forEach(t => localStream.removeTrack(t));
                if (newVideoState && videoTrack) {
                    localStream.addTrack(videoTrack);
                }
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = null;
                    localVideoRef.current.srcObject = localStream;
                }
            }, 200);
        }
        updateParticipantState(isMicOn, newVideoState, isHandRaised);
    };

    const showHandRaiseGhost = (uid, name) => {
        playHandRaiseSound();
        const notifId = `${uid}-${Date.now()}`;
        setHandRaiseNotifications((prev) => [
            ...prev.filter((n) => n.uid !== uid),
            { id: notifId, uid, name },
        ]);
        if (handRaiseTimers.current[uid]) {
            clearTimeout(handRaiseTimers.current[uid]);
        }
        handRaiseTimers.current[uid] = setTimeout(() => {
            setHandRaiseNotifications((prev) => prev.filter((n) => n.uid !== uid));
            delete handRaiseTimers.current[uid];
        }, 4000);
    };

    const toggleHandRaise = () => {
        const newHand = !isHandRaised;
        setIsHandRaised(newHand);
        setHandRaisedUsers((prev) => {
            const next = { ...prev };
            if (newHand) {
                next[userId] = displayName;
                showHandRaiseGhost(userId, "You");
            } else {
                delete next[userId];
                setHandRaiseNotifications((prev) => prev.filter((n) => n.uid !== userId));
                if (handRaiseTimers.current[userId]) {
                    clearTimeout(handRaiseTimers.current[userId]);
                    delete handRaiseTimers.current[userId];
                }
            }
            return next;
        });

        if (participantWsRef.current && participantWsRef.current.readyState === WebSocket.OPEN) {
            participantWsRef.current.send(JSON.stringify({
                type: "hand_raise",
                user_id: userId,
                user_name: displayName,
                is_raised: newHand
            }));
        }

        updateParticipantState(isMicOn, isVideoOn, newHand);
    };

    const handleKickParticipant = async (targetUserId, targetName) => {
        if (typeof targetUserId === "string" && targetUserId.startsWith("bot-")) {
            setSimulatedBots((prev) => prev.filter((b) => b.user_id !== targetUserId));
            toast.success(`Removed simulated participant: ${targetName || targetUserId}`);
            return;
        }
        try {
            await microserviceApi.post(`/api/meetings/moderate/`, {
                meeting_id: meetingId,
                action: "kick",
                target_identity: targetUserId
            });
            toast.success(`Kicked ${targetName} successfully.`);
        } catch (error) {
            console.error("Failed to kick participant:", error);
            toast.error("Failed to kick participant.");
        }
    };

    const handleEndMeeting = async () => {
        try {
            await microserviceApi.post(`/api/meetings/moderate/`, {
                meeting_id: meetingId,
                action: "end_meeting"
            });
            toast.success("Meeting ended successfully.");
            navigate("/thank-you", {
                state: {
                    company,
                    letter,
                    api_key,
                    meetingId: meetingId,
                    role: userRole,
                    name: participantName
                }
            });
        } catch (error) {
            console.error("Failed to end meeting:", error);
            toast.error("Failed to end meeting.");
        }
    };

    const handleLeave = () => {
        navigate("/thank-you", {
            state: {
                company,
                letter,
                api_key,
                meetingId: meetingId,
                role: searchParams.get("role"),
                name: searchParams.get("name") || participantName
            }
        });
    };

    const [screenShareNotice, setScreenShareNotice] = useState("");
    const screenShareNoticeTimerRef = useRef(null);

    const showScreenShareNotice = (text) => {
        setScreenShareNotice(text);
        if (screenShareNoticeTimerRef.current) {
            clearTimeout(screenShareNoticeTimerRef.current);
        }
        screenShareNoticeTimerRef.current = setTimeout(() => {
            setScreenShareNotice("");
        }, 3000);
    };

    useEffect(() => {
        return () => {
            if (screenShareNoticeTimerRef.current) {
                clearTimeout(screenShareNoticeTimerRef.current);
            }
        };
    }, []);

    const handleScreenShare = async () => {
        try {
            if (isAnotherUserSharing) {
                showScreenShareNotice(`${sharerLabel} is already sharing the screen. Only one participant can share at a time.`);
                return;
            }
            const room = lkRoomRef.current;
            if (room && room.state === "connected") {
                // Attempt normal screen share via LiveKit (uses getDisplayMedia under the hood)
                const trackPub = await room.localParticipant.setScreenShareEnabled(true);
                const track = trackPub.track;
                if (track && track.mediaStreamTrack) {
                    const stream = new MediaStream([track.mediaStreamTrack]);
                    setScreenStream(stream);
                    setIsLocalScreenSharing(true);
                    setScreenSharer({ user_id: userId, name: displayName });
                    setSharerLabel(displayName);

                    track.mediaStreamTrack.onended = () => {
                        stopSharing();
                    };

                    try {
                        await startScreenShare(meetingId, userId);
                    } catch (err) {
                        console.warn("Failed to notify backend of screen share start:", err);
                    }
                }
            }
        } catch (err) {
            // Mobile browsers often reject getDisplayMedia – provide graceful feedback
            if (isMobileDevice()) {
                toast.error("Screen sharing is not supported on this mobile device. You can still view others' shared screens.");
            } else {
                console.error("Failed to start screen share:", err);
                toast.error("Failed to start screen share. Please try again.");
            }
        }
    };

    const stopSharing = async () => {
        try {
            const room = lkRoomRef.current;
            if (room && room.state === "connected") {
                await room.localParticipant.setScreenShareEnabled(false);
            }
        } catch (err) {
            console.warn("Failed to stop screen share in LiveKit:", err);
        }
        setScreenStream(null);
        setIsLocalScreenSharing(false);
        setScreenSharer(null);
        setSharerLabel("");
        try {
            await stopScreenShare(meetingId, userId);
        } catch (err) {
            console.warn("Failed to notify backend of screen share stop:", err);
        }
    };

    const handleShareClick = () => {
        if (isAnotherUserSharing) {
            showScreenShareNotice(
                `${sharerLabel} is already sharing the screen. Only one participant can share at a time.`
            );
            return;
        }
        if (isLocalScreenSharing) {
            stopSharing();
        } else {
            handleScreenShare();
        }
    };

    const switchAudioDevice = async (deviceId) => {
        if (lkRoomRef.current && lkRoomRef.current.state === "connected") {
            try {
                await lkRoomRef.current.switchActiveDevice("audioinput", deviceId);
                toast.success("Audio device switched.");
            } catch (err) {
                console.error("Failed to switch audio device:", err);
                toast.error("Failed to switch audio device.");
            }
        }
    };

    const switchVideoDevice = async (deviceId) => {
        if (lkRoomRef.current && lkRoomRef.current.state === "connected") {
            try {
                await lkRoomRef.current.switchActiveDevice("videoinput", deviceId);
                toast.success("Video device switched.");
            } catch (err) {
                console.error("Failed to switch video device:", err);
                toast.error("Failed to switch video device.");
            }
        }
    };

    return (
        <div className="h-[100dvh] max-h-full w-full bg-[#f4f4f5] flex flex-col overflow-hidden font-sans">

            {/* ✋ HAND RAISE GHOST NOTIFICATIONS */}
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-50 flex flex-col-reverse items-center gap-3 pointer-events-none">
                {handRaiseNotifications.map((notif) => (
                    <div
                        key={notif.id}
                        className="flex items-center gap-3 bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.18)] rounded-2xl px-5 py-3"
                        style={{ animation: "handRaiseIn 0.4s cubic-bezier(0.34,1.56,0.64,1) both" }}
                    >
                        {notif.isPresence ? (
                            <>
                                <span className="text-2xl">{notif.presenceType === "joined" ? "👋" : "🚪"}</span>
                                <div>
                                    <p className="text-sm font-bold text-slate-800 leading-tight">
                                        {notif.presenceType === "joined"
                                            ? `${notif.name} joined the meeting`
                                            : `${notif.name} left the meeting`}
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {notif.presenceType === "joined" ? "Welcome!" : "See you later"}
                                    </p>
                                </div>
                            </>
                        ) : (
                            <>
                                <span className="text-2xl animate-hand-wave">✋</span>
                                <div>
                                    <p className="text-sm font-bold text-slate-800 leading-tight">
                                        {notif.name === "You" ? "You raised your hand" : `${notif.name} raised their hand`}
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">Everyone can see this</p>
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>

            {screenShareNotice && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 text-white px-4 py-2 rounded-xl z-50 shadow-lg">
                    {screenShareNotice}
                </div>
            )}

            <Header
                isSidebarOpen={showHandRaise || showParticipants || showMenuPage || showAddParticipant}
                meetingTitle={meetingTitle}
                isRecording={isRecording}
                setIsRecording={setIsRecording}
                recordingStopped={recordingStopped}
                setRecordingStopped={setRecordingStopped}
                recordingTime={recordingTime}
                setRecordingTime={setRecordingTime}
                formatTime={formatTime}
                showParticipants={showParticipants}
                setShowParticipants={setShowParticipants}
                showHandRaise={showHandRaise}
                setShowHandRaise={setShowHandRaise}
                setShowMenuPage={setShowMenuPage}
                handRaiseCount={liveHandRaiseCount}
                activeParticipantsCount={allLiveParticipants.length || 1}
                localConnectionQuality={localConnectionQuality}
                onOpenAdjustView={() => setIsAdjustViewOpen(true)}
            />

            <main className="flex-1 flex min-h-0 overflow-hidden relative bg-[#f5f5f7]">
                {/* Dedicated remote audio renderer (independent of camera/video tile state) */}
                <div className="hidden" aria-hidden="true" data-testid="remote-audio-renderer">
                    {remoteAudioTracks.map(({ sid, peerId, track }) => (
                        <RemoteAudioTrackPlayer key={sid} sid={sid} peerId={peerId} track={track} />
                    ))}
                </div>



                {/* 💬 FLOATING CHAT TOASTS */}
                <div className="absolute bottom-6 left-6 z-40 flex flex-col gap-3 pointer-events-none">
                    {chatToasts.map(toast => (
                        <div key={toast.id} className="bg-slate-900/95 backdrop-blur-xl shadow-2xl border border-slate-700 rounded-2xl p-4 min-w-[250px] max-w-sm animate-slide-up pointer-events-auto transition-all">
                            <div className="flex items-center gap-2 mb-1.5">
                                <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-[9px] font-bold text-white uppercase">
                                    {toast.sender.substring(0, 2)}
                                </div>
                                <p className="text-[11px] font-bold text-blue-400">{toast.sender}</p>
                            </div>
                            <p className="text-sm text-white/95 leading-relaxed">{toast.text}</p>
                        </div>
                    ))}
                </div>

                <VideoStage
                    showParticipantsGrid={showParticipantsGrid}
                    setShowParticipantsGrid={setShowParticipantsGrid}
                    showHandRaise={showHandRaise}
                    showParticipants={showParticipants}
                    setShowParticipants={setShowParticipants}
                    setShowHandRaise={setShowHandRaise}
                    setShowMenuPage={setShowMenuPage}
                    participantName={displayName}
                    localVideoRef={localVideoRef}
                    isVideoOn={isVideoOn}
                    isMicOn={isMicOn}
                    remoteMicStates={remoteMicStates}
                    remoteVideoStates={remoteVideoStates}
                    remoteStreams={remoteStreams}
                    roomPeers={roomPeers}
                    handRaiseCount={liveHandRaiseCount}
                    handRaisedUsers={handRaisedUsers}
                    activeSpeakers={activeSpeakers}
                    liveParticipants={allLiveParticipants}
                    userId={userId}
                    activeReactions={activeReactions}
                    simulatedBots={simulatedBots}
                    onAddSimulatedBot={handleAddSimulatedBot}
                    onSetSimulatedBotCount={handleSetSimulatedBotCount}
                    onClearSimulatedBots={handleClearSimulatedBots}
                    pinnedId={pinnedId}
                    pinnedScope={pinnedScope}
                    onPinParticipant={handlePinParticipant}
                    onUnpin={handleUnpin}
                    isAdmin={isAdmin}
                    onMuteParticipant={handleMuteParticipant}
                    onLowerHand={handleLowerHand}
                    layoutMode={layoutMode}
                    maxTiles={maxTiles}
                    hideNonVideo={hideNonVideo}
                />

                <ScreenShareModule
                    userId={userId}
                    displayName={displayName}
                    isMicOn={isMicOn}
                    isVideoOn={isVideoOn}
                    localVideoRef={localVideoRef}
                    isLocalScreenSharing={isLocalScreenSharing}
                    isAnotherUserSharing={isAnotherUserSharing}
                    screenSharer={screenSharer}
                    screenStream={screenStream}
                    stopSharing={stopSharing}
                    liveParticipants={allLiveParticipants}
                    simulatedBots={simulatedBots}
                    remoteStreams={remoteStreams}
                    remoteMicStates={remoteMicStates}
                    remoteVideoStates={remoteVideoStates}
                    roomPeers={roomPeers}
                    activeSpeakers={activeSpeakers}
                    isAdmin={isAdmin}
                    onMuteParticipant={handleMuteParticipant}
                    onLowerHand={handleLowerHand}
                    handRaisedUsers={handRaisedUsers}
                    pinnedId={pinnedId}
                    onPinParticipant={handlePinParticipant}
                    onUnpin={handleUnpin}
                    captionsEnabled={captionsEnabled}
                    onToggleCaptions={toggleCaptions}
                    transcriptHistory={transcriptHistory}
                />

                <Sidebar
                    showHandRaise={showHandRaise}
                    setShowHandRaise={setShowHandRaise}
                    showParticipants={showParticipants}
                    setShowParticipants={setShowParticipants}
                    showParticipantsGrid={showParticipantsGrid}
                    setShowParticipantsGrid={setShowParticipantsGrid}
                    showMenuPage={showMenuPage}
                    setShowMenuPage={setShowMenuPage}
                    showAddParticipant={showAddParticipant}
                    setShowAddParticipant={setShowAddParticipant}
                    handRaiseMembers={handRaiseMembers}
                    handRaisedUsers={handRaisedUsers}
                    liveParticipants={allLiveParticipants}
                    setShowParticipantsDirect={setShowParticipantsGrid}
                    meetingId={meetingId}
                    userId={userId}
                    participantName={participantName}
                    activeMenu={activeMenu}
                    setActiveMenu={setActiveMenu}
                    onNewChatMessage={handleNewChatMessage}
                    isAdmin={isAdmin}
                    onMuteParticipant={handleMuteParticipant}
                    onMuteAll={handleMuteAll}
                    onLowerHand={handleLowerHand}
                    pinnedId={pinnedId}
                    onPinParticipant={handlePinParticipant}
                    onUnpin={handleUnpin}
                    captionsEnabled={captionsEnabled}
                    onToggleCaptions={toggleCaptions}
                    transcriptHistory={transcriptHistory}
                />

                {/* LIVE CAPTIONS OVERLAY */}
                {captionsEnabled && activeCaptions.length > 0 && (
                    <div
                        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(92%,680px)] pointer-events-none flex flex-col gap-1.5 items-center"
                        aria-live="polite"
                        data-testid="live-captions-overlay"
                    >
                        {activeCaptions.map((cap) => (
                            <div
                                key={cap.senderId}
                                className="bg-[#1d1d1f]/85 backdrop-blur-md text-white px-4 py-2 rounded-xl shadow-lg border border-white/10 text-center max-w-full"
                            >
                                <span className="text-xs font-semibold text-[#60a5fa] mr-1.5">
                                    {cap.sender}:
                                </span>
                                <span className={`text-sm leading-snug ${cap.isFinal ? "text-white" : "text-white/80 italic"}`}>
                                    {cap.text}
                                </span>
                            </div>
                        ))}
                    </div>
                )}

                {/* EMOJI RAIN OVERLAY */}
                <div className="absolute inset-0 pointer-events-none z-[9999] overflow-hidden">
                    {floatingReactions.map(r => (
                        <div
                            key={r.id}
                            className={`absolute top-[100%] ${r.animClass || 'animate-emoji-float'} drop-shadow-lg`}
                            style={{
                                left: `${r.left}%`,
                                animationDuration: `${r.duration}s`,
                                animationDelay: `${r.delay}s`,
                                ...r.extraStyle
                            }}
                        >
                            <ReactionIcon emoji={r.emoji} size={r.size} />
                        </div>
                    ))}
                </div>
            </main>
            <Footer
                isSidebarOpen={showHandRaise || showParticipants || showMenuPage || showAddParticipant}
                meetingId={meetingId}
                isMicOn={isMicOn}
                toggleMic={toggleMic}
                isVideoOn={isVideoOn}
                toggleVideo={toggleVideo}
                isHandRaised={isHandRaised}
                toggleHandRaise={toggleHandRaise}
                showMenuPage={showMenuPage}
                setShowMenuPage={setShowMenuPage}
                showParticipants={showParticipants}
                setShowParticipants={setShowParticipants}
                setShowHandRaise={setShowHandRaise}
                isLocalScreenSharing={isLocalScreenSharing}
                isAnotherUserSharing={isAnotherUserSharing}
                sharerLabel={sharerLabel}
                handleShareClick={handleShareClick}
                onAddParticipantsClick={() => { setShowAddParticipant(true); setShowParticipants(false); setShowHandRaise(false); setShowMenuPage(false); }}
                userRole={userRole}
                handleKickParticipant={handleKickParticipant}
                handleEndMeeting={handleEndMeeting}
                handleLeave={handleLeave}
                liveParticipants={allLiveParticipants}
                switchAudioDevice={switchAudioDevice}
                switchVideoDevice={switchVideoDevice}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
                unreadChatCount={unreadChatCount}
                onReaction={handleReaction}
                captionsEnabled={captionsEnabled}
                onToggleCaptions={toggleCaptions}
            />

            {/* 🪟 ADJUST VIEW (LAYOUT & TILES MODAL) */}
            <AdjustViewModal
                isOpen={isAdjustViewOpen}
                onClose={() => setIsAdjustViewOpen(false)}
                layoutMode={layoutMode}
                setLayoutMode={setLayoutMode}
                maxTiles={maxTiles}
                setMaxTiles={setMaxTiles}
                hideNonVideo={hideNonVideo}
                setHideNonVideo={setHideNonVideo}
            />
        </div>
    );
};

export default Meeting;