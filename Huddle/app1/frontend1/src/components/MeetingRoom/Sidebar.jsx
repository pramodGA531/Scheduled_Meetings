import React, { useState, useEffect, useRef, useMemo } from "react";
import {
    Search,
    X,
    SendHorizontal,
    Mail,
    CheckCircle2,
    Loader2,
    UserPlus,
    Save,
    MicOff,
    Pin,
    Hand,
} from "lucide-react";
import { microserviceApi, getSdkConfig } from "../../services/api";
import toast from "react-hot-toast";

const getWsBaseUrl = () => {
    const sdk = getSdkConfig();
    if (sdk.enabled && sdk.wsUrl) {
        return sdk.wsUrl;
    }
    if (sdk.enabled && sdk.apiBaseUrl) {
        return sdk.apiBaseUrl.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    }
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}`;
};

const INVITE_STORAGE_KEY = (meetingId) => `invited_participants_${meetingId}`;

const Sidebar = ({
    showHandRaise,
    setShowHandRaise,
    showParticipants,
    setShowParticipants,
    showMenuPage,
    setShowMenuPage,
    showAddParticipant,
    setShowAddParticipant,
    handRaiseMembers = [],
    handRaisedUsers = {},
    participantMembers = [],
    liveParticipants = [],
    userId,
    participantName,
    meetingId,
    activeMenu,
    setActiveMenu,
    onNewChatMessage,
    isAdmin = false,
    onMuteParticipant,
    onMuteAll,
    onLowerHand,
    pinnedId,
    onPinParticipant,
    onUnpin,
    captionsEnabled = false,
    onToggleCaptions,
    transcriptHistory = [],
}) => {
    const [message, setMessage] = useState("");
    const [chatMessages, setChatMessages] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAll, setShowAll] = useState(false);
    const chatBottomRef = useRef(null);

    // Notes State
    const [notesText, setNotesText] = useState("");

    const handleSaveNotes = () => {
        if (!notesText.trim()) {
            toast.error("Notes are empty!");
            return;
        }
        const blob = new Blob([notesText], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Meeting_Notes_${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success("Notes saved successfully!");
    };

    // ── Add Participants panel state ──────────────────────────────────────────
    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteLoading, setInviteLoading] = useState(false);
    const [invitedList, setInvitedList] = useState(() => {
        if (!meetingId) return [];
        try {
            const stored = localStorage.getItem(INVITE_STORAGE_KEY(meetingId));
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const parsedEmails = inviteEmail
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean);

    const onNewChatMessageRef = useRef(onNewChatMessage);
    useEffect(() => {
        onNewChatMessageRef.current = onNewChatMessage;
    }, [onNewChatMessage]);

    const persistInvited = (list) => {
        try {
            localStorage.setItem(
                INVITE_STORAGE_KEY(meetingId),
                JSON.stringify(list),
            );
        } catch {
            /* ignore */
        }
        setInvitedList(list);
    };

    const handleInvite = async (e) => {
        e.preventDefault();
        if (parsedEmails.length === 0) return;

        const invalidEmails = parsedEmails.filter((e) => !emailRegex.test(e));
        if (invalidEmails.length > 0) {
            toast.error(`Invalid email: ${invalidEmails.join(", ")}`);
            return;
        }

        const newEmails = parsedEmails.filter(
            (em) => !invitedList.includes(em),
        );
        if (newEmails.length === 0) {
            toast("All these emails were already invited.", { icon: "ℹ️" });
            setInviteEmail("");
            return;
        }

        setInviteLoading(true);
        try {
            await Promise.all(
                newEmails.map((singleEmail) =>
                    microserviceApi.post(
                        "/api/meeting/invite/",
                        { meeting_id: meetingId, email: singleEmail },
                    ),
                ),
            );

            toast.success(
                `Successfully invited ${newEmails.length} participant(s)!`,
            );
            persistInvited([...invitedList, ...newEmails]);
            setInviteEmail("");
        } catch (error) {
            console.error("Invite error:", error);
            toast.error(
                error.response?.data?.error || "Failed to send invitation(s).",
            );
        } finally {
            setInviteLoading(false);
        }
    };

    const handleRemoveInvited = (emailToRemove) => {
        persistInvited(invitedList.filter((em) => em !== emailToRemove));
    };
    // ─────────────────────────────────────────────────────────────────────────

    const displayParticipants = React.useMemo(() => {
        if (liveParticipants && liveParticipants.length > 0) {
            const list = [];
            list.push({
                id: userId,
                name: `${participantName || "You"} (You)`,
                isSelf: true,
                rawName: participantName || "You",
            });
            liveParticipants.forEach((p) => {
                if (p.user_id !== userId) {
                    const cleanName = p.name
                        ? p.name.replace(/_[a-zA-Z0-9]{5}$/, "")
                        : "Remote User";
                    list.push({
                        id: p.user_id,
                        name: cleanName,
                        isSelf: false,
                        rawName: cleanName,
                        micOn: p.mic_on,
                    });
                }
            });
            return list;
        }
        return (participantMembers || []).map((m, i) => ({
            id: `member-${i}`,
            name: typeof m === "string" ? m : m.name,
            isSelf: false,
            rawName: typeof m === "string" ? m : m.name,
        }));
    }, [liveParticipants, participantMembers, participantName, userId]);

    const filteredParticipants = useMemo(() => {
        if (!searchQuery.trim()) return displayParticipants;
        const q = searchQuery.toLowerCase().trim();
        return displayParticipants.filter((p) => {
            const name = typeof p === "string" ? p : p.name || "";
            return name.toLowerCase().includes(q);
        });
    }, [displayParticipants, searchQuery]);

    const visibleParticipants = showAll
        ? filteredParticipants
        : filteredParticipants.slice(0, 10);
    const chatSocketRef = useRef(null);

    // Fetch chat history
    useEffect(() => {
        if (!meetingId) return;

        const loadChatHistory = async () => {
            try {
                const response = await microserviceApi.get(
                    `/api/chat/${meetingId}/`,
                );
                const data = response.data || [];
                const formatted = data.map((msg) => ({
                    sender: msg.user,
                    text: msg.message,
                    user_id: msg.user_id,
                }));
                setChatMessages(formatted);
            } catch (err) {
                console.error("Failed to load chat history:", err);
            }
        };

        loadChatHistory();
    }, [meetingId]);

    // Chat WebSocket connection with auto-reconnect
    useEffect(() => {
        if (!meetingId) return;

        let socket = null;
        let reconnectTimeout = null;
        let retryCount = 0;
        const maxRetries = 10;
        let isUnmounted = false;

        const connect = () => {
            if (isUnmounted) return;
            const wsUrl = `${getWsBaseUrl()}/ws/chat/${meetingId}/`;
            console.log("[ChatWS] Connecting to", wsUrl);
            socket = new WebSocket(wsUrl);
            chatSocketRef.current = socket;

            socket.onopen = () => {
                if (isUnmounted) {
                    socket.close();
                    return;
                }
                console.log("[ChatWS] Connected to", wsUrl);
                retryCount = 0;
            };

            socket.onmessage = (event) => {
                if (isUnmounted) return;
                try {
                    const data = JSON.parse(event.data);
                    const newMsg = {
                        sender: data.sender || "Unknown",
                        text: data.message,
                        user_id: data.user_id,
                    };
                    setChatMessages((prev) => [
                        ...prev,
                        newMsg,
                    ]);
                    if (onNewChatMessageRef.current) {
                        onNewChatMessageRef.current(newMsg);
                    }
                } catch (err) {
                    console.error("[ChatWS] Failed to parse message", err);
                }
            };

            socket.onerror = (err) => {
                console.warn("[ChatWS] Error", err);
            };

            socket.onclose = (event) => {
                if (isUnmounted) return;
                console.log("[ChatWS] Closed:", event.code, event.reason);
                chatSocketRef.current = null;
                if (retryCount < maxRetries) {
                    retryCount++;
                    const backoff = Math.min(
                        1000 * Math.pow(2, retryCount),
                        10000,
                    );
                    console.log(
                        `[ChatWS] Reconnecting in ${backoff}ms (attempt ${retryCount}/${maxRetries})`,
                    );
                    reconnectTimeout = setTimeout(connect, backoff);
                } else {
                    console.error(
                        "[ChatWS] Max retries reached. Chat unavailable.",
                    );
                }
            };
        };

        connect();

        return () => {
            isUnmounted = true;
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
            if (socket) {
                if (
                    socket.readyState === WebSocket.OPEN ||
                    socket.readyState === WebSocket.CONNECTING
                ) {
                    socket.close();
                }
            }
            chatSocketRef.current = null;
        };
    }, [meetingId]);

    // Auto-scroll chat to bottom whenever new messages arrive
    useEffect(() => {
        if (chatBottomRef.current) {
            chatBottomRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [chatMessages]);

    const handleSendMessage = () => {
        if (message.trim() === "") return;

        if (
            chatSocketRef.current &&
            chatSocketRef.current.readyState === WebSocket.OPEN
        ) {
            chatSocketRef.current.send(
                JSON.stringify({
                    user_id: userId,
                    sender: participantName,
                    message: message,
                }),
            );
            setMessage("");
        } else {
            console.warn("WebSocket is not open");
        }
    };

    if (
        !showHandRaise &&
        !showParticipants &&
        !showMenuPage &&
        !showAddParticipant
    )
        return null;

    return (
        <>
            {/* PARTICIPANTS & HAND RAISE PANEL */}
            {(showHandRaise || showParticipants) && !showMenuPage && (
                <>
                    {/* Mobile Backdrop */}
                    <div
                        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
                        onClick={() => {
                            setShowHandRaise(false);
                            setShowParticipants(false);
                        }}
                    />
                    <div className="fixed md:relative inset-y-0 right-0 z-[60] w-full max-w-sm md:max-w-none md:w-80 lg:w-88 xl:w-96 bg-white border-l border-[#e0e0e0] p-4 flex flex-col h-full shadow-2xl md:shadow-none animate-slide-in-right">
                    <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-[#e0e0e0]">
                        <h2 className="text-[17px] font-semibold text-[#1d1d1f] tracking-[-0.37px] flex items-center gap-2">
                            {showHandRaise ? (
                                <>
                                    <span>✋</span>
                                    <span>Hand Raise</span>
                                    {handRaiseMembers.length > 0 && (
                                        <span className="ml-1 bg-[#0066cc] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
                                            {handRaiseMembers.length}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <>
                                    <span>Participants</span>
                                    <span className="ml-1 bg-[#0066cc]/10 text-[#0066cc] text-[12px] font-semibold px-2 py-0.5 rounded-full">
                                        {displayParticipants.length}
                                    </span>
                                </>
                            )}
                        </h2>
                        <button
                            onClick={() => {
                                setShowHandRaise(false);
                                setShowParticipants(false);
                            }}
                            className="w-7 h-7 rounded-full border border-[#e0e0e0] hover:bg-[#f5f5f7] flex items-center justify-center text-[#1d1d1f] transition-all active:scale-95 cursor-pointer text-sm"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    {/* SEARCH INPUT */}
                    <div className="relative mb-3">
                        <Search
                            size={14}
                            className="absolute left-3.5 top-3 text-[#7a7a7a]"
                        />
                        <input
                            type="text"
                            placeholder="Search participants..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-[#f5f5f7] border border-[#e0e0e0] focus:border-[#0066cc] focus:bg-white rounded-full py-2 pl-9 pr-4 text-xs text-[#1d1d1f] outline-none transition-all tracking-[-0.12px]"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery("")}
                                className="absolute right-3 top-2.5 text-[#7a7a7a] hover:text-[#1d1d1f]"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {/* ADMIN MUTE ALL BUTTON */}
                    {isAdmin && !showHandRaise && (
                        <div className="mb-3">
                            <button
                                type="button"
                                onClick={() => {
                                    if (window.confirm("Mute all participants in the meeting?")) {
                                        onMuteAll?.();
                                    }
                                }}
                                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-full bg-[#ff3b30]/10 hover:bg-[#ff3b30]/15 text-[#ff3b30] font-medium text-xs tracking-[-0.22px] border border-[#ff3b30]/20 active:scale-95 transition-all cursor-pointer shadow-xs"
                            >
                                <MicOff size={13} />
                                <span>Mute All Participants</span>
                            </button>
                        </div>
                    )}

                    <div className="space-y-2 overflow-y-auto flex-1 pr-0.5">
                        {showHandRaise && handRaiseMembers.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full py-10 gap-3 text-[#7a7a7a]">
                                <span className="text-4xl opacity-40">✋</span>
                                <p className="text-sm font-medium tracking-[-0.22px]">
                                    No hands raised yet
                                </p>
                            </div>
                        ) : visibleParticipants.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center text-[#7a7a7a]">
                                <p className="text-xs">No participants found</p>
                            </div>
                        ) : (
                            (showHandRaise
                                ? Object.keys(handRaisedUsers).length > 0
                                    ? Object.entries(handRaisedUsers).map(([uid, name]) => ({
                                          id: uid,
                                          name,
                                          isSelf: String(uid) === String(userId),
                                      }))
                                    : handRaiseMembers
                                : visibleParticipants
                            ).map((member, index) => {
                                const memberName = typeof member === "string" ? member : member.name || "User";
                                const memberId = typeof member === "string" ? `idx-${index}` : member.id;
                                const isSelf = typeof member === "object" ? member.isSelf : member.includes("(You)");
                                const isMemberPinned = pinnedId === memberId;
                                const isMemberHandRaised = Boolean(handRaisedUsers?.[memberId]);
                                const initial = memberName.replace(" (You)", "").trim().charAt(0).toUpperCase() || "U";

                                return (
                                    <div
                                        key={memberId || index}
                                        className="border border-[#e0e0e0] hover:border-[#cccccc] rounded-[14px] px-3 py-2 flex items-center justify-between gap-2.5 bg-white transition-all group"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            {showHandRaise ? (
                                                <div className="w-8 h-8 rounded-full bg-[#0066cc]/10 text-[#0066cc] flex items-center justify-center shrink-0 relative">
                                                    <span className="text-xs">👤</span>
                                                    <span className="absolute -top-1 -right-1 text-[10px]">✋</span>
                                                </div>
                                            ) : (
                                                <div className="w-8 h-8 rounded-full bg-[#f5f5f7] border border-[#e0e0e0] flex items-center justify-center text-xs font-semibold text-[#1d1d1f] shrink-0">
                                                    {initial}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <span className="text-xs font-medium text-[#1d1d1f] block truncate tracking-[-0.12px]">
                                                    {memberName}
                                                </span>
                                                {isSelf && (
                                                    <span className="text-[10px] text-[#0066cc] font-medium">You</span>
                                                )}
                                            </div>
                                        </div>

                                        {/* PARTICIPANT ACTIONS: LOWER HAND, MUTE & PIN */}
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {/* Admin Lower Hand Button */}
                                            {isAdmin && !isSelf && isMemberHandRaised && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onLowerHand?.(memberId, memberName);
                                                    }}
                                                    className="px-2 py-1 rounded-full bg-[#ff9500]/10 hover:bg-[#ff9500]/20 text-[#cc7700] text-[11px] font-medium tracking-[-0.12px] transition-all active:scale-95 flex items-center gap-1 cursor-pointer border border-[#ff9500]/30"
                                                    title={`Lower ${memberName}'s hand`}
                                                >
                                                    <Hand size={11} className="text-[#ff9500]" />
                                                    <span>Lower</span>
                                                </button>
                                            )}

                                            {/* Admin Mute Button */}
                                            {isAdmin && !isSelf && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onMuteParticipant?.(memberId, memberName);
                                                    }}
                                                    className="px-2 py-1 rounded-full bg-[#f5f5f7] hover:bg-[#ff3b30]/10 text-[#1d1d1f] hover:text-[#ff3b30] text-[11px] font-medium tracking-[-0.12px] transition-all active:scale-95 flex items-center gap-1 cursor-pointer border border-[#e0e0e0]"
                                                    title={`Mute ${memberName}`}
                                                >
                                                    <MicOff size={11} className="text-[#ff3b30]" />
                                                    <span>Mute</span>
                                                </button>
                                            )}

                                            {/* Pin Button */}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isMemberPinned) {
                                                        onUnpin?.();
                                                    } else {
                                                        onPinParticipant?.(memberId, "self");
                                                    }
                                                }}
                                                className={`w-6 h-6 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                                                    isMemberPinned
                                                        ? "bg-[#0066cc] text-white"
                                                        : "bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f] border border-[#e0e0e0]"
                                                }`}
                                                title={isMemberPinned ? "Unpin participant" : "Pin to desk"}
                                            >
                                                <Pin size={11} className={isMemberPinned ? "rotate-45" : ""} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        {/* View All / Show Less inside the scrollable list */}
                        {!showHandRaise &&
                            !showAll &&
                            filteredParticipants.length > 10 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAll(true)}
                                    className="w-full border border-[#e0e0e0] bg-[#f5f5f7] hover:bg-[#e0e0e0] rounded-[14px] px-3 py-2 flex items-center justify-between cursor-pointer text-[#1d1d1f] transition-all active:scale-95"
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-[#1d1d1f] text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                                            +{filteredParticipants.length - 10}
                                        </div>
                                        <span className="text-xs font-medium tracking-[-0.12px]">
                                            View All Participants
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-semibold text-[#0066cc]">
                                        {filteredParticipants.length} total
                                    </span>
                                </button>
                            )}

                        {!showHandRaise &&
                            showAll &&
                            filteredParticipants.length > 10 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAll(false)}
                                    className="w-full border border-dashed border-[#e0e0e0] bg-[#f5f5f7]/50 rounded-[14px] px-3 py-2 flex items-center justify-center hover:bg-[#f5f5f7] cursor-pointer text-[#7a7a7a] transition-all font-medium text-xs tracking-[-0.12px] active:scale-95"
                                >
                                    Show Less
                                </button>
                            )}
                    </div>
                </div>
                </>
            )}

            {/* MENU PANEL (Chat/Notes/AI) */}
            {showMenuPage && (
                <>
                    {/* Mobile Backdrop */}
                    <div
                        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
                        onClick={() => setShowMenuPage(false)}
                    />
                    <div className="fixed md:relative inset-y-0 right-0 z-[60] w-full max-w-sm md:max-w-none md:w-80 lg:w-88 xl:w-96 bg-white border-l border-[#e0e0e0] p-4 h-full flex flex-col shadow-2xl md:shadow-none animate-slide-in-right">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                        <h2 className="text-[18px] font-bold text-slate-800">
                            Menu
                        </h2>
                        <button
                            onClick={() => setShowMenuPage(false)}
                            className="w-7 h-7 rounded-lg border flex items-center justify-center hover:bg-slate-50 text-slate-500 cursor-pointer"
                        >
                            <X size={16} />
                        </button>
                    </div>

                    <div className="mt-5 bg-slate-100 rounded-full p-1 flex items-center shadow-inner">
                        {["chat", "notes", "assistance"].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveMenu(tab)}
                                className={`flex-1 py-2 rounded-full text-sm font-bold cursor-pointer ${activeMenu === tab ? "bg-[#0f2a78] text-white" : "text-slate-500"}`}
                            >
                                {tab === "assistance"
                                    ? "AI"
                                    : tab.charAt(0).toUpperCase() +
                                      tab.slice(1)}
                            </button>
                        ))}
                    </div>

                    <div className="mt-5 flex-1 overflow-hidden flex flex-col">
                        {activeMenu === "chat" && (
                            <div className="flex flex-col h-full">
                                <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                                    {chatMessages.map((msg, i) => {
                                        const isSelf =
                                            msg.user_id === userId ||
                                            msg.sender === "You" ||
                                            msg.sender === participantName;
                                        return (
                                            <div
                                                key={i}
                                                className={`flex ${isSelf ? "justify-end" : "justify-start"}`}
                                            >
                                                <div
                                                    className={`max-w-[85%] px-4 py-2.5 rounded-2xl ${isSelf ? "bg-[#0f2a78] text-white rounded-tr-none" : "bg-slate-100 text-slate-700 rounded-tl-none"}`}
                                                >
                                                    <p className="text-[10px] font-bold mb-0.5 opacity-80">
                                                        {isSelf
                                                            ? "You"
                                                            : msg.sender}
                                                    </p>
                                                    <p className="text-sm">
                                                        {msg.text}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div ref={chatBottomRef} />
                                </div>
                                <div className="mt-4 flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={message}
                                        onChange={(e) =>
                                            setMessage(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" &&
                                                !e.shiftKey
                                            ) {
                                                e.preventDefault();
                                                handleSendMessage();
                                            }
                                        }}
                                        placeholder="Type a message..."
                                        className="flex-1 border border-slate-200 rounded-2xl px-4 py-3 text-sm outline-none"
                                    />
                                    <button
                                        onClick={handleSendMessage}
                                        className="w-12 h-12 rounded-2xl bg-[#0f2a78] text-white flex items-center justify-center cursor-pointer"
                                    >
                                        <SendHorizontal size={18} />
                                    </button>
                                </div>
                            </div>
                        )}
                        {activeMenu === "notes" && (
                            <div className="flex flex-col h-full gap-3">
                                <textarea
                                    value={notesText}
                                    onChange={(e) => setNotesText(e.target.value)}
                                    placeholder="Write meeting notes..."
                                    className="flex-1 border border-slate-200 rounded-2xl p-4 outline-none resize-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100/50 transition-all text-sm text-slate-700"
                                ></textarea>
                                <button
                                    onClick={handleSaveNotes}
                                    className="w-full py-2.5 rounded-xl bg-[#0f2a78] hover:bg-[#0c2263] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg transition-all"
                                >
                                    <Save size={16} />
                                    Save as .txt
                                </button>
                            </div>
                        )}
                        {activeMenu === "assistance" && (
                            <div className="flex flex-col gap-4">
                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center justify-between">
                                    <div>
                                        <p className="font-bold text-slate-750">
                                            AI Transcription
                                        </p>
                                        <p className="text-xs text-slate-400 mt-0.5">
                                            {captionsEnabled ? "Live captions enabled" : "Live captions paused"}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => onToggleCaptions?.()}
                                        className={`w-14 h-7 rounded-full flex items-center px-1 cursor-pointer ${captionsEnabled ? "bg-[#0f2a78]" : "bg-slate-300"}`}
                                    >
                                        <div
                                            className={`w-5 h-5 rounded-full bg-white transition-transform ${captionsEnabled ? "translate-x-7" : ""}`}
                                        ></div>
                                    </button>
                                </div>
                                {captionsEnabled && (
                                    <div className="space-y-2.5 overflow-y-auto max-h-[300px]">
                                        {transcriptHistory.length === 0 ? (
                                            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs text-slate-400 text-center">
                                                Listening for speech... Captions will appear here as participants speak.
                                            </div>
                                        ) : (
                                            transcriptHistory.map((item) => (
                                                <div key={item.id} className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5">
                                                    <p className="text-sm text-slate-700">
                                                        <span className="font-semibold">
                                                            {item.sender}:
                                                        </span>{" "}
                                                        {item.text}
                                                    </p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
                </>
            )}

            {/* ADD PARTICIPANTS PANEL */}
            {showAddParticipant && !showMenuPage && (
                <div className="absolute sm:relative inset-0 sm:inset-auto z-50 sm:z-auto w-full sm:w-[20%] sm:min-w-[300px] bg-white rounded-none border border-slate-200/80 p-4 flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.02)] animate-slide-in-right">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-5">
                        <h2 className="text-[17px] font-bold text-slate-800 flex items-center gap-2">
                            <UserPlus size={17} className="text-[#1e2b72]" />
                            Invite Participants
                        </h2>
                        <button
                            onClick={() => setShowAddParticipant(false)}
                            className="w-6 h-6 border border-slate-350 hover:border-slate-500 rounded flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            ×
                        </button>
                    </div>

                    <p className="text-[11px] text-slate-400 font-medium -mt-3 mb-4">
                        Only the host can invite participants.
                    </p>

                    {/* Invite form */}
                    <form
                        onSubmit={handleInvite}
                        className="flex flex-col gap-3"
                    >
                        <div>
                            <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail
                                    size={14}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                />
                                <input
                                    type="text"
                                    placeholder="email@example.com, ..."
                                    value={inviteEmail}
                                    onChange={(e) =>
                                        setInviteEmail(e.target.value)
                                    }
                                    disabled={inviteLoading}
                                    className="w-full border border-slate-200 focus:border-[#1e2b72] focus:ring-2 focus:ring-[#1e2b72]/10 rounded-xl py-2.5 pl-8 pr-3 text-sm outline-none transition-all"
                                />
                            </div>

                            {/* Live chip preview */}
                            {parsedEmails.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                    {parsedEmails.map((em) => {
                                        const isValid = emailRegex.test(em);
                                        const already =
                                            invitedList.includes(em);
                                        return (
                                            <span
                                                key={em}
                                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                                    already
                                                        ? "bg-green-50 border-green-200 text-green-700"
                                                        : isValid
                                                          ? "bg-blue-50 border-blue-200 text-[#1e2b72]"
                                                          : "bg-red-50 border-red-200 text-red-600"
                                                }`}
                                            >
                                                {already ? "✓ " : ""}
                                                {em}
                                                {!isValid && " (invalid)"}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={inviteLoading || !inviteEmail.trim()}
                            className="w-full h-10 rounded-xl bg-[#1e2b72] hover:bg-[#152060] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg disabled:opacity-50 transition-all"
                        >
                            {inviteLoading ? (
                                <>
                                    <Loader2 className="size-4 animate-spin" />{" "}
                                    Sending...
                                </>
                            ) : (
                                "Send Invite"
                            )}
                        </button>
                    </form>

                    {/* Already invited list */}
                    {invitedList.length > 0 && (
                        <div className="mt-4 flex-1 overflow-hidden flex flex-col">
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                                Already Invited ({invitedList.length})
                            </p>
                            <div className="overflow-y-auto flex-1 space-y-1.5 pr-0.5">
                                {invitedList.map((em) => (
                                    <div
                                        key={em}
                                        className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl group"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <CheckCircle2
                                                size={13}
                                                className="text-emerald-500 shrink-0"
                                            />
                                            <span className="text-xs font-semibold text-slate-700 truncate">
                                                {em}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleRemoveInvited(em)
                                            }
                                            className="w-5 h-5 rounded-full flex items-center justify-center text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100 shrink-0 cursor-pointer"
                                            title="Remove from list"
                                        >
                                            <X size={11} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
};

export default Sidebar;
