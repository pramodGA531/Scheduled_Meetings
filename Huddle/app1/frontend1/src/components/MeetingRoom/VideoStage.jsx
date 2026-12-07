import { useMemo, useState, useEffect, useRef } from "react";
import {
    MicOff,
    ChevronLeft,
    ChevronRight,
    Bot,
    Users,
    Sparkles,
    Pin,
} from "lucide-react";
import ReactionIcon from "./ReactionIcon";

const HandRaiseIcon = ({ size = 14, className = "" }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 19 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
    >
        <path
            d="M18.002 15V7.5C18.002 6.672 17.361 6 16.522 6C16.002 6 15.002 6.3 15.002 7.5M15.002 7.5V4.5C15.002 3.672 14.361 3 13.522 3C13.015 3 12.002 3.3 12.002 4.5M15.002 7.5V10M12.002 4.5V2.5C12.002 1.672 11.361 1 10.522 1C9.68195 1 9.00195 1.672 9.00195 2.5V4.5M12.002 4.5V10M9.00195 4.5C9.00195 3.3 8.00895 3 7.50195 3C6.66195 3 6.00195 3.691 6.00195 4.52V13M9.00195 4.5V10"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            stroke="currentColor"
        />
        <path
            d="M18.0018 15.0004C18.0018 19.0004 14.8678 21.0004 11.0018 21.0004C7.1358 21.0004 5.8058 20.0004 2.8058 15.0004L1.2348 12.3954C0.698802 11.5274 1.1278 10.4014 2.1158 10.0814C2.4389 9.97632 2.78647 9.97289 3.11158 10.0716C3.43669 10.1703 3.72368 10.3664 3.9338 10.6334L6.0018 13.0334"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            stroke="currentColor"
        />
    </svg>
);

// Sub-component for reliable live video streaming & playback
export const ParticipantVideo = ({ isLocal, localVideoRef, stream, isVideoOn }) => {
    const videoElementRef = useRef(null);

    useEffect(() => {
        const attachStream = () => {
            const el = videoElementRef.current;
            if (!el) return;

            const targetStream = isLocal
                ? localVideoRef?.current?.srcObject
                : stream;

            if (targetStream && el.srcObject !== targetStream) {
                el.srcObject = targetStream;
                el.play().catch(() => {});
            }
        };

        attachStream();
        // Poll briefly during initial WebRTC / camera negotiation
        const interval = setInterval(attachStream, 250);
        const timer = setTimeout(() => clearInterval(interval), 4000);

        return () => {
            clearInterval(interval);
            clearTimeout(timer);
        };
    }, [isLocal, localVideoRef, stream, isVideoOn]);

    return (
        <video
            ref={videoElementRef}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover object-[center_20%] z-0 transform -scale-x-100"
        />
    );
};

const VideoStage = ({
    participantName,
    localVideoRef,
    isVideoOn,
    isMicOn,
    remoteMicStates = {},
    remoteVideoStates = {},
    remoteStreams = [],
    roomPeers = {},
    handRaisedUsers = {},
    activeSpeakers = [],
    liveParticipants = [],
    userId,
    activeReactions = {},
    simulatedBots = [],
    onAddSimulatedBot,
    onSetSimulatedBotCount,
    pinnedId = null,
    pinnedScope = "self",
    onPinParticipant,
    onUnpin,
    isAdmin = false,
    onMuteParticipant,
    onLowerHand,
    layoutMode = "auto",
    maxTiles = 8,
    hideNonVideo = false,
}) => {
    // ==========================================
    // 1. LIVE SYNCHRONIZED PARTICIPANTS
    // ==========================================
    const activeParticipants = useMemo(() => {
        const seenUserIds = new Set();
        const seenIds = new Set();
        const list = [];

        // Always add You first
        list.push({
            id: "local-user",
            realUserId: userId,
            name: `${participantName || "User"} (You)`,
            isLocal: true,
            stream: null,
            micOn: isMicOn,
            videoOn: isVideoOn,
        });
        seenUserIds.add(userId);
        seenIds.add("local-user");

        // Add Remote Users from the server-authoritative liveParticipants list
        const remoteParticipants = (liveParticipants || []).filter(
            (p) => p.user_id !== userId,
        );

        remoteParticipants.forEach((p) => {
            const cleanId = p.id || `remote-${p.user_id}`;
            const cleanUserId = p.user_id;

            if (seenUserIds.has(cleanUserId) || seenIds.has(cleanId)) {
                return;
            }
            seenUserIds.add(cleanUserId);
            seenIds.add(cleanId);

            const rStream = remoteStreams.find(
                (r) =>
                    r.peerId === p.user_id ||
                    roomPeers[r.peerId]?.user_id === p.user_id,
            );
            const cleanName = p.name
                ? p.name.replace(/_[a-zA-Z0-9]{5}$/, "")
                : "Remote User";

            list.push({
                id: cleanId,
                realUserId: cleanUserId,
                name: cleanName,
                isLocal: false,
                stream: rStream ? rStream.stream : null,
                micOn:
                    remoteMicStates[p.user_id] !== undefined
                        ? remoteMicStates[p.user_id]
                        : (p.mic_on !== undefined ? p.mic_on : false),
                videoOn:
                    remoteVideoStates[p.user_id] !== undefined
                        ? remoteVideoStates[p.user_id]
                        : (p.video_on !== undefined ? p.video_on : false),
            });
        });

        // Ensure all simulated bots are explicitly included in stage
        (simulatedBots || []).forEach((bot) => {
            if (seenUserIds.has(bot.user_id) || seenIds.has(`bot-${bot.user_id}`)) {
                return;
            }
            seenUserIds.add(bot.user_id);
            seenIds.add(`bot-${bot.user_id}`);
            list.push({
                id: `bot-${bot.user_id}`,
                realUserId: bot.user_id,
                name: bot.name,
                isLocal: false,
                stream: null,
                micOn: bot.mic_on !== undefined ? bot.mic_on : true,
                videoOn: false,
            });
        });

        if (hideNonVideo) {
            return list.filter(
                (p) =>
                    p.isLocal ||
                    p.videoOn ||
                    String(p.realUserId) === String(pinnedId) ||
                    String(p.id) === String(pinnedId),
            );
        }

        return list;
    }, [
        participantName,
        userId,
        liveParticipants,
        remoteStreams,
        roomPeers,
        isMicOn,
        isVideoOn,
        remoteMicStates,
        remoteVideoStates,
        simulatedBots,
        hideNonVideo,
        pinnedId,
    ]);

    // ==========================================
    // 2. RESPONSIVE BREAKPOINT & MOBILE PAGINATION
    // Standard Mobile Grid: 3 rows x 2 cols (max 6 participants per page)
    // ==========================================
    const [windowWidth, setWindowWidth] = useState(
        typeof window !== "undefined" ? window.innerWidth : 1200
    );

    useEffect(() => {
        const handleResize = () => setWindowWidth(window.innerWidth);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const isMobile = windowWidth < 768;

    // Slide Pagination (Mobile 3:2 standard = 6; Desktop = maxTiles)
    const [currentPage, setCurrentPage] = useState(0);

    // Track the last active speaker so Spotlight remains stable during speech pauses
    const [lastActiveSpeakerId, setLastActiveSpeakerId] = useState(null);
    if (activeSpeakers && activeSpeakers.length > 0 && String(activeSpeakers[0]) !== lastActiveSpeakerId) {
        setLastActiveSpeakerId(String(activeSpeakers[0]));
    }

    // Floating draggable simulated bots toolbar position & handlers
    const [botBarPos, setBotBarPos] = useState({ x: 0, y: 0 });
    const isDraggingBotBar = useRef(false);
    const dragStartRef = useRef({ mouseX: 0, mouseY: 0, posX: 0, posY: 0 });

    useEffect(() => {
        const handlePointerMove = (e) => {
            if (!isDraggingBotBar.current) return;
            const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
            const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
            const dx = clientX - dragStartRef.current.mouseX;
            const dy = clientY - dragStartRef.current.mouseY;
            setBotBarPos({
                x: dragStartRef.current.posX + dx,
                y: dragStartRef.current.posY + dy,
            });
        };

        const handlePointerUp = () => {
            isDraggingBotBar.current = false;
        };

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("touchmove", handlePointerMove);
        window.addEventListener("touchend", handlePointerUp);
        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("touchmove", handlePointerMove);
            window.removeEventListener("touchend", handlePointerUp);
        };
    }, [botBarPos]);

    // Active Spotlight / Dominant participant
    const dominantParticipant = useMemo(() => {
        // In Spotlight mode: ACTIVE SPEAKER has the absolute highest priority!
        if (layoutMode === "spotlight") {
            // 1. Current active speaker
            if (activeSpeakers && activeSpeakers.length > 0) {
                const speaker = activeParticipants.find(
                    (p) =>
                        activeSpeakers.includes(p.realUserId) ||
                        activeSpeakers.includes(p.id) ||
                        activeSpeakers.some(
                            (s) =>
                                String(p.realUserId) === String(s) ||
                                String(p.id) === String(s) ||
                                String(p.realUserId).includes(String(s)) ||
                                String(p.id).includes(String(s)),
                        ),
                );
                if (speaker) return speaker;
            }

            // 2. Most recent active speaker (sticky during brief sentence pauses)
            if (lastActiveSpeakerId) {
                const lastSpeaker = activeParticipants.find(
                    (p) =>
                        String(p.realUserId) === lastActiveSpeakerId ||
                        String(p.id) === lastActiveSpeakerId ||
                        String(p.realUserId).includes(lastActiveSpeakerId) ||
                        String(p.id).includes(lastActiveSpeakerId),
                );
                if (lastSpeaker) return lastSpeaker;
            }

            // 3. Pinned participant if set
            if (pinnedId) {
                const pinned = activeParticipants.find(
                    (p) =>
                        String(p.realUserId) === String(pinnedId) ||
                        String(p.id) === String(pinnedId),
                );
                if (pinned) return pinned;
            }

            // 4. First remote attendee or self
            return (
                activeParticipants.find((p) => !p.isLocal) ||
                activeParticipants[0] ||
                null
            );
        }

        // Auto / Sidebar mode:
        if (pinnedId) {
            const found = activeParticipants.find(
                (p) =>
                    String(p.realUserId) === String(pinnedId) ||
                    String(p.id) === String(pinnedId),
            );
            if (found) return found;
        }
        if (activeSpeakers && activeSpeakers.length > 0) {
            const speaker = activeParticipants.find(
                (p) =>
                    activeSpeakers.includes(p.realUserId) ||
                    activeSpeakers.includes(p.id) ||
                    activeSpeakers.some(
                        (s) =>
                            String(p.realUserId) === String(s) ||
                            String(p.id) === String(s) ||
                            String(p.realUserId).includes(String(s)) ||
                            String(p.id).includes(String(s)),
                    ),
            );
            if (speaker) return speaker;
        }
        return (
            activeParticipants.find((p) => !p.isLocal) ||
            activeParticipants[0] ||
            null
        );
    }, [layoutMode, pinnedId, activeSpeakers, lastActiveSpeakerId, activeParticipants]);

    // Pinned / Spotlight participant resolution based on layoutMode
    const pinnedParticipant = useMemo(() => {
        if (layoutMode === "spotlight") return dominantParticipant;
        if (layoutMode === "sidebar") return dominantParticipant;
        if (layoutMode === "tiled") return null; // In Tiled mode, show balanced grid
        // Auto mode: If someone is pinned, show sidebar; otherwise grid
        if (!pinnedId) return null;
        return activeParticipants.find(
            (p) =>
                String(p.realUserId) === String(pinnedId) ||
                String(p.id) === String(pinnedId),
        );
    }, [layoutMode, dominantParticipant, pinnedId, activeParticipants]);

    const otherParticipants = useMemo(() => {
        if (!pinnedParticipant) return activeParticipants;
        return activeParticipants.filter(
            (p) =>
                String(p.realUserId) !== String(pinnedParticipant.realUserId) &&
                String(p.id) !== String(pinnedParticipant.id),
        );
    }, [pinnedParticipant, activeParticipants]);

    // Slide sizing: mobile = 6 (3:2), desktop = maxVisibleTiles (default 8 = 2:4 ratio)
    const maxVisibleTiles = maxTiles || 8;
    const pageSize = isMobile ? 6 : maxVisibleTiles;

    const totalPages = useMemo(() => {
        return Math.max(1, Math.ceil(activeParticipants.length / pageSize));
    }, [activeParticipants.length, pageSize]);

    const safeCurrentPage = Math.min(currentPage, Math.max(0, totalPages - 1));
    if (safeCurrentPage !== currentPage) {
        setCurrentPage(safeCurrentPage);
    }

    // Touch, wheel, and swipe handlers for slides (mobile swipe up/down, desktop swipe left/right & wheel)
    const touchStartY = useRef(null);
    const touchStartX = useRef(null);
    const wheelLockRef = useRef(false);

    const handleTouchStart = (e) => {
        if (totalPages <= 1 || pinnedParticipant) return;
        touchStartY.current = e.touches[0].clientY;
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e) => {
        if (totalPages <= 1 || pinnedParticipant || touchStartY.current === null) return;
        const endY = e.changedTouches[0].clientY;
        const endX = e.changedTouches[0].clientX;
        const diffY = touchStartY.current - endY;
        const diffX = touchStartX.current - endX;

        if (isMobile) {
            // Mobile: swipe UP for next slide, DOWN for previous slide
            if (Math.abs(diffY) > 35 && Math.abs(diffY) > Math.abs(diffX) * 1.2) {
                if (diffY > 0) {
                    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
                } else {
                    setCurrentPage((prev) => Math.max(0, prev - 1));
                }
            }
        } else {
            // Desktop touch/trackpad: horizontal or vertical swipe
            if (Math.abs(diffX) > 35) {
                if (diffX > 0) {
                    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
                } else {
                    setCurrentPage((prev) => Math.max(0, prev - 1));
                }
            } else if (Math.abs(diffY) > 35) {
                if (diffY > 0) {
                    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
                } else {
                    setCurrentPage((prev) => Math.max(0, prev - 1));
                }
            }
        }
        touchStartY.current = null;
        touchStartX.current = null;
    };

    const handleWheel = (e) => {
        if (totalPages <= 1 || pinnedParticipant || wheelLockRef.current) return;
        const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (Math.abs(delta) > 25) {
            wheelLockRef.current = true;
            setTimeout(() => { wheelLockRef.current = false; }, 350);
            if (delta > 0) {
                setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
            } else {
                setCurrentPage((prev) => Math.max(0, prev - 1));
            }
        }
    };

    // Keyboard navigation (ArrowLeft/ArrowRight, PageUp/PageDown)
    useEffect(() => {
        if (totalPages <= 1 || pinnedParticipant) return;
        const handleKeyDown = (e) => {
            if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
            if (e.key === "ArrowLeft" || e.key === "PageUp") {
                setCurrentPage((p) => Math.max(0, p - 1));
            } else if (e.key === "ArrowRight" || e.key === "PageDown") {
                setCurrentPage((p) => Math.min(totalPages - 1, p + 1));
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [totalPages, pinnedParticipant]);

    // Current slide participants slice
    const pagedParticipants = useMemo(() => {
        const start = currentPage * pageSize;
        return activeParticipants.slice(start, start + pageSize);
    }, [currentPage, pageSize, activeParticipants]);

    // ==========================================
    // 3. COLOR PALETTE (ORIGINAL)
    // ==========================================
    const getParticipantInitials = (name) => {
        if (!name) return "U";
        const cleanName = name.replace(" (You)", "").trim();
        const parts = cleanName.split(/\s+/);
        if (parts.length > 1) return (parts[0][0] + parts[1][0]).toUpperCase();
        return cleanName.substring(0, Math.min(2, cleanName.length)).toUpperCase();
    };

    const getParticipantTheme = (index) => {
        const themes = [
            "bg-emerald-50 text-emerald-700 border-emerald-100 border",
            "bg-pink-50 text-pink-700 border-pink-100 border",
            "bg-blue-50 text-blue-700 border-blue-100 border",
            "bg-purple-50 text-purple-700 border-purple-100 border",
            "bg-amber-50 text-amber-700 border-amber-100 border",
            "bg-teal-50 text-teal-700 border-teal-100 border",
        ];
        return themes[index % themes.length];
    };

    // ==========================================
    // 4. AUTO-SCALABLE ZERO-CUT GRID CALCULATOR
    // Ratio progression:
    // 1:1, 1:2, 1:3, 2:2, 2:3, 2:4, 2:5, 2:6, 3:4, 3:5, 3:6...
    // Fills container width with zero cuts & no scrolling
    // ==========================================
    const outerStageRef = useRef(null);
    const [stageSize, setStageSize] = useState({
        width: typeof window !== "undefined" ? window.innerWidth : 1200,
        height: typeof window !== "undefined" ? window.innerHeight - 140 : 600,
    });

    useEffect(() => {
        const el = outerStageRef.current;
        if (!el) return;
        let rafId = null;

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 50 && height > 50) {
                    cancelAnimationFrame(rafId);
                    rafId = requestAnimationFrame(() => {
                        setStageSize((prev) => {
                            if (
                                Math.abs(prev.width - width) < 4 &&
                                Math.abs(prev.height - height) < 4
                            ) {
                                return prev;
                            }
                            return { width, height };
                        });
                    });
                }
            }
        });

        observer.observe(el);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(rafId);
        };
    }, []);

    const count = pagedParticipants.length;

    const { cols, rows, gap } = useMemo(() => {
        let targetCols;
        let screenRows;

        if (isMobile) {
            // Mobile standard 3:2 layout (up to 6 cards: 3 rows, 2 columns)
            if (count <= 1) {
                targetCols = 1; screenRows = 1;
            } else if (count === 2) {
                targetCols = 1; screenRows = 2;
            } else if (count <= 4) {
                targetCols = 2; screenRows = 2;
            } else {
                targetCols = 2; screenRows = 3; // 3:2 standard (5 or 6 participants)
            }
        } else {
            // Desktop tile specifications per slider setting (6, 8, 9, 16, 30, 49)
            // Default 8 tiles = 2 rows x 4 columns (2:4 ratio, ideal for laptop widescreen)
            const TILE_SPECS = {
                6: { cols: 3, rows: 2 },
                8: { cols: 4, rows: 2 },
                9: { cols: 3, rows: 3 },
                16: { cols: 4, rows: 4 },
                30: { cols: 6, rows: 5 },
                49: { cols: 7, rows: 7 },
            };

            const spec = TILE_SPECS[maxVisibleTiles] || TILE_SPECS[8];

            if (totalPages > 1) {
                // Multi-slide view: keep slide dimensions identical across all slides so tiles remain uniform
                targetCols = spec.cols;
                screenRows = spec.rows;
            } else {
                // Single slide (all participants fit in 1 page): scale dynamically to fill screen comfortably
                if (count <= 1) {
                    targetCols = 1; screenRows = 1;
                } else if (count === 2) {
                    targetCols = 2; screenRows = 1;
                } else if (count === 3) {
                    targetCols = 3; screenRows = 1;
                } else if (count === 4) {
                    targetCols = 2; screenRows = 2;
                } else if (count <= 6) {
                    targetCols = 3; screenRows = 2;
                } else if (count <= 8) {
                    targetCols = 4; screenRows = 2;
                } else if (count <= 9) {
                    targetCols = 3; screenRows = 3;
                } else if (count <= 12) {
                    targetCols = 4; screenRows = 3;
                } else if (count <= 16) {
                    targetCols = 4; screenRows = 4;
                } else if (count <= 20) {
                    targetCols = 5; screenRows = 4;
                } else if (count <= 25) {
                    targetCols = 5; screenRows = 5;
                } else if (count <= 30) {
                    targetCols = 6; screenRows = 5;
                } else if (count <= 35) {
                    targetCols = 7; screenRows = 5;
                } else if (count <= 42) {
                    targetCols = 7; screenRows = 6;
                } else {
                    targetCols = 7; screenRows = 7;
                }
            }
        }

        const gridGap = isMobile ? 8 : (targetCols > 4 ? 8 : 12);
        const safePadX = isMobile ? 8 : 12;
        const safePadY = isMobile ? 8 : 12;

        const availW = Math.max(100, stageSize.width - safePadX * 2);
        const availH = Math.max(100, stageSize.height - safePadY * 2);
        void availW;
        void availH;

        return {
            cols: targetCols,
            rows: screenRows,
            gap: gridGap,
        };
    }, [count, stageSize, isMobile, totalPages, maxVisibleTiles]);

    return (
        <div
            className={`relative rounded-none overflow-hidden bg-[#f5f5f7] h-auto transition-all duration-300 w-full flex-1 flex flex-col`}
        >
            {/* 🔥 HIDDEN ANCHOR: Keeps local camera stream active in memory */}
            <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="hidden"
            />

            {/* ================= MAIN ZERO-CUT STAGE ================= */}
            <div
                ref={outerStageRef}
                className="relative w-full h-full bg-[#f5f5f7] flex flex-col flex-1 min-h-0 overflow-hidden"
            >
                {/* FLOATING DRAGGABLE SIMULATION BOTS TOOLBAR (COMMENTED OUT)
                {simulatedBots && simulatedBots.length > 0 && (
                    <div
                        style={{
                            transform: `translate3d(${botBarPos.x}px, ${botBarPos.y}px, 0)`,
                            touchAction: "none",
                        }}
                        className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-auto select-none animate-fade-in"
                    >
                        <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-[20px] border border-[#e0e0e0] shadow-[0_4px_24px_rgba(0,0,0,0.12)] rounded-full px-3 py-1.5 text-xs text-[#1d1d1f]">
                            <div
                                onPointerDown={handleBotBarDragStart}
                                onTouchStart={handleBotBarDragStart}
                                className="flex items-center gap-1 pr-2 border-r border-[#e0e0e0] cursor-grab active:cursor-grabbing text-[#7a7a7a] hover:text-[#1d1d1f] transition-colors"
                                title="Drag to reposition anywhere on screen"
                            >
                                <GripVertical size={14} className="text-[#86868b]" />
                                <Bot size={13} className="text-[#0066cc]" />
                                <span className="font-semibold text-[#1d1d1f] text-xs">{simulatedBots.length} Bots</span>
                            </div>

                            <button
                                type="button"
                                onClick={() => onAddSimulatedBot?.(1)}
                                className="px-2 py-0.5 rounded-full bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f] font-normal transition-all active:scale-95 cursor-pointer text-xs shrink-0"
                                title="Add 1 more bot"
                            >
                                +1
                            </button>
                            <button
                                type="button"
                                onClick={() => onAddSimulatedBot?.(5)}
                                className="px-2 py-0.5 rounded-full bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f] font-normal transition-all active:scale-95 cursor-pointer text-xs shrink-0"
                                title="Add 5 more bots"
                            >
                                +5
                            </button>
                            <button
                                type="button"
                                onClick={() => onSetSimulatedBotCount?.(6)}
                                className={`px-2 py-0.5 rounded-full transition-all active:scale-95 cursor-pointer text-xs shrink-0 ${
                                    simulatedBots.length === 6
                                        ? "bg-[#0066cc] text-white font-medium shadow-xs"
                                        : "bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f]"
                                }`}
                                title="Set 6 bots (1 full 3:2 mobile page)"
                            >
                                6
                            </button>
                            <button
                                type="button"
                                onClick={() => onSetSimulatedBotCount?.(12)}
                                className={`px-2 py-0.5 rounded-full transition-all active:scale-95 cursor-pointer text-xs shrink-0 ${
                                    simulatedBots.length === 12
                                        ? "bg-[#0066cc] text-white font-medium shadow-xs"
                                        : "bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f]"
                                }`}
                                title="Set 12 bots"
                            >
                                12
                            </button>
                            <button
                                type="button"
                                onClick={() => onSetSimulatedBotCount?.(24)}
                                className={`px-2 py-0.5 rounded-full transition-all active:scale-95 cursor-pointer text-xs shrink-0 ${
                                    simulatedBots.length === 24
                                        ? "bg-[#0066cc] text-white font-medium shadow-xs"
                                        : "bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f]"
                                }`}
                                title="Set 24 bots"
                            >
                                24
                            </button>
                            <button
                                type="button"
                                onClick={() => onSetSimulatedBotCount?.(49)}
                                className={`px-2 py-0.5 rounded-full transition-all active:scale-95 cursor-pointer text-xs shrink-0 ${
                                    simulatedBots.length === 49
                                        ? "bg-[#0066cc] text-white font-medium shadow-xs"
                                        : "bg-[#f5f5f7] hover:bg-[#e0e0e0] text-[#1d1d1f]"
                                }`}
                                title="Set 49 bots"
                            >
                                49
                            </button>
                            <button
                                type="button"
                                onClick={() => onClearSimulatedBots?.()}
                                className="px-2 py-0.5 rounded-full bg-[#ff3b30]/10 hover:bg-[#ff3b30]/20 text-[#ff3b30] font-medium transition-all active:scale-95 cursor-pointer text-xs ml-0.5 shrink-0"
                                title="Remove all simulated bots"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                )} */}

                {/* THE UNIFIED STAGE CONTAINER */}
                <div
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                    onWheel={handleWheel}
                    className="relative w-full flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden p-2 sm:p-3 select-none"
                >
                    {/* MOBILE VERTICAL PAGINATION DOTS (ON RIGHT EDGE) */}
                    {isMobile && totalPages > 1 && !pinnedParticipant && (
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-1.5 bg-black/60 backdrop-blur-md px-1.5 py-2.5 rounded-full shadow-lg pointer-events-auto">
                            {Array.from({ length: totalPages }).map((_, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setCurrentPage(idx)}
                                    className={`transition-all duration-300 rounded-full cursor-pointer ${
                                        currentPage === idx
                                            ? "w-2 h-4 bg-[#0066cc]"
                                            : "w-2 h-2 bg-white/40 hover:bg-white/80"
                                    }`}
                                    title={`Page ${idx + 1}`}
                                />
                            ))}
                        </div>
                    )}

                    {pinnedParticipant ? (
                        /* ================= PINNED SPOTLIGHT STAGE (RIGHT SIDEBAR) ================= */
                        <div className="relative w-full h-full flex flex-col md:flex-row items-center justify-between overflow-hidden gap-3 animate-fade-in">
                            {/* Dominant Pinned Participant Tile (Left / Center) */}
                            <div className="relative flex-1 w-full h-full min-w-0 min-h-0 flex items-center justify-center">
                                <div
                                    className={`relative w-full h-full rounded-[20px] overflow-hidden bg-white shadow-[0_4px_24px_rgba(0,0,0,0.08)] flex items-center justify-center group transition-all duration-300 ${
                                        activeSpeakers.includes(pinnedParticipant.realUserId) ||
                                        activeSpeakers.includes(pinnedParticipant.id) ||
                                        activeSpeakers.some(
                                            (s) =>
                                                String(pinnedParticipant.realUserId) === String(s) ||
                                                String(pinnedParticipant.id) === String(s),
                                        )
                                            ? "ring-4 ring-[#0066cc] border-transparent"
                                            : "border border-[#e0e0e0]"
                                    }`}
                                >
                                    {/* Video Stream or Avatar */}
                                    {pinnedParticipant.isLocal
                                        ? isVideoOn
                                            ? (
                                                <ParticipantVideo
                                                    isLocal={true}
                                                    localVideoRef={localVideoRef}
                                                    stream={null}
                                                    isVideoOn={isVideoOn}
                                                />
                                            )
                                            : null
                                        : pinnedParticipant.stream && pinnedParticipant.videoOn !== false
                                            ? (
                                                <ParticipantVideo
                                                    isLocal={false}
                                                    localVideoRef={localVideoRef}
                                                    stream={pinnedParticipant.stream}
                                                    isVideoOn={true}
                                                />
                                            )
                                            : null}

                                    {/* Avatar fallback if video is off */}
                                    {((pinnedParticipant.isLocal && !isVideoOn) ||
                                        (!pinnedParticipant.isLocal &&
                                            (!pinnedParticipant.stream || pinnedParticipant.videoOn === false))) && (
                                        <>
                                            <div className="absolute inset-0 bg-[#fafafc] z-0" />
                                            <div className="w-24 h-24 rounded-full flex items-center justify-center font-semibold text-3xl shadow-sm border bg-blue-50 text-blue-700 border-blue-100 z-10">
                                                <span className="tracking-[-0.28px]">
                                                    {getParticipantInitials(pinnedParticipant.name)}
                                                </span>
                                            </div>
                                        </>
                                    )}

                                    {/* Floating Apple Top Pill: Status & Actions */}
                                    <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
                                        {pinnedId ? (
                                            <>
                                                <div className="bg-[#1d1d1f]/80 backdrop-blur-[16px] text-white px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-xs border border-white/10">
                                                    <Pin size={12} className="rotate-45 text-[#0066cc]" />
                                                    <span>Pinned {pinnedScope === "everyone" ? "for everyone" : "for you"}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => onUnpin?.()}
                                                    className="bg-white/95 hover:bg-white text-[#1d1d1f] hover:text-[#ff3b30] px-3 py-1 rounded-full text-xs font-semibold shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1 border border-[#e0e0e0]"
                                                    title="Unpin participant"
                                                >
                                                    <span>Unpin</span>
                                                </button>
                                            </>
                                        ) : layoutMode === "spotlight" ? (
                                            <div className="bg-[#1d1d1f]/85 backdrop-blur-[16px] text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-2 shadow-xs border border-white/10 ring-2 ring-[#0066cc]">
                                                <span className="w-2.5 h-2.5 rounded-full bg-[#0066cc] animate-ping" />
                                                <span>
                                                    {activeSpeakers.includes(pinnedParticipant.realUserId) ||
                                                    activeSpeakers.includes(pinnedParticipant.id) ||
                                                    activeSpeakers.some(
                                                        (s) =>
                                                            String(pinnedParticipant.realUserId) === String(s) ||
                                                            String(pinnedParticipant.id) === String(s),
                                                    )
                                                        ? `🎙️ ${pinnedParticipant.name} is speaking`
                                                        : `Spotlight • ${pinnedParticipant.name}`}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="bg-[#1d1d1f]/80 backdrop-blur-[16px] text-white px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-xs border border-white/10">
                                                <span>Speaker View</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Hand Raised Badge */}
                                    {handRaisedUsers[pinnedParticipant.realUserId] && (
                                        <div className="absolute top-3 left-3 bg-[#ff9500] text-white rounded-full px-2.5 py-1 z-20 shadow-md ring-2 ring-white/80 flex items-center gap-1.5 animate-badge-in">
                                            <HandRaiseIcon size={13} className="animate-hand-wave" />
                                            <span className="text-[11px] font-semibold tracking-tight">Hand Raised</span>
                                        </div>
                                    )}

                                    {/* Mic Off Badge */}
                                    {!pinnedParticipant.micOn && (
                                        <div className="absolute top-3 right-3 bg-[#ff3b30]/95 backdrop-blur-md text-white rounded-full px-2.5 py-1 z-20 shadow-sm border border-white/20 flex items-center gap-1.5 animate-badge-in">
                                            <MicOff size={13} strokeWidth={2.2} />
                                            <span className="text-[11px] font-semibold tracking-tight">Muted</span>
                                        </div>
                                    )}

                                    {/* Active Reaction */}
                                    {activeReactions[pinnedParticipant.realUserId] && (
                                        <div className="absolute inset-0 z-[100] pointer-events-none flex justify-center w-full h-full items-center">
                                            <span className="drop-shadow-xl animate-emoji-float inline-flex">
                                                <ReactionIcon emoji={activeReactions[pinnedParticipant.realUserId]} size={56} />
                                            </span>
                                        </div>
                                    )}

                                    {/* Apple Frosted Name Pill */}
                                    <div className="absolute bottom-3 left-3 z-20 pointer-events-none">
                                        <div className="bg-[#1d1d1f]/75 backdrop-blur-[16px] px-3 py-1.5 rounded-full border border-white/10 shadow-xs flex items-center gap-1.5">
                                            <p className="text-white text-[13px] font-medium tracking-[-0.12px]">
                                                {pinnedParticipant.name}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right Sidebar of remaining participants */}
                            {otherParticipants.length > 0 && layoutMode !== "spotlight" && (
                                <div className="w-full md:w-56 lg:w-64 shrink-0 h-28 md:h-full flex flex-row md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto no-scrollbar py-1 pr-1 pl-1">
                                    {otherParticipants.map((member, index) => {
                                        const hasVideo = member.isLocal
                                            ? isVideoOn
                                            : !!member.stream && member.videoOn !== false;
                                        const isSpeaking = activeSpeakers.includes(member.realUserId);

                                        return (
                                            <div
                                                key={`strip-${member.id}-${index}`}
                                                onClick={() => onPinParticipant?.(member.realUserId, "self")}
                                                className={`relative w-40 md:w-full h-full md:h-auto md:aspect-video shrink-0 rounded-[14px] overflow-hidden bg-white shadow-xs transition-all duration-200 flex items-center justify-center cursor-pointer group hover:scale-[1.02] ${
                                                    isSpeaking
                                                        ? "ring-2 ring-[#0066cc] border-transparent"
                                                        : "border border-[#e0e0e0] hover:border-[#0066cc]"
                                                }`}
                                                title={`Click to pin ${member.name}`}
                                            >
                                                {hasVideo ? (
                                                    <ParticipantVideo
                                                        isLocal={member.isLocal}
                                                        localVideoRef={localVideoRef}
                                                        stream={member.stream}
                                                        isVideoOn={hasVideo}
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full flex items-center justify-center font-medium text-xs border bg-slate-50 text-slate-700 border-slate-200">
                                                        {getParticipantInitials(member.name)}
                                                    </div>
                                                )}

                                                {handRaisedUsers[member.realUserId] && (
                                                    <div className="absolute top-1.5 left-1.5 bg-[#ff9500] text-white rounded-full p-1 z-20 shadow-sm ring-1 ring-white/80 animate-badge-in" title="Hand raised">
                                                        <HandRaiseIcon size={10} className="animate-hand-wave" />
                                                    </div>
                                                )}

                                                {!member.micOn && (
                                                    <div className="absolute top-1.5 right-1.5 bg-[#ff3b30]/95 text-white rounded-full p-1 z-20 shadow-sm border border-white/20 animate-badge-in" title="Muted">
                                                        <MicOff size={10} strokeWidth={2.2} />
                                                    </div>
                                                )}

                                                <div className="absolute bottom-1.5 left-1.5 z-20 pointer-events-none">
                                                    <div className="bg-[#1d1d1f]/75 backdrop-blur-md px-1.5 py-0.5 rounded-full border border-white/10 flex items-center">
                                                        <p className="text-white text-[10px] font-medium truncate max-w-[90px]">
                                                            {member.name}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Hover Pin Action */}
                                                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-30">
                                                    <span className="bg-white/95 text-[#0066cc] p-1.5 rounded-full shadow-xs">
                                                        <Pin size={12} />
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* ================= BALANCED SCALABLE GRID (FILLS ENTIRE STAGE) ================= */
                        <div
                            key={currentPage}
                            style={{
                                display: "grid",
                                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                                gap: `${gap}px`,
                            }}
                            className="w-full h-full min-h-0 min-w-0 animate-fade-in"
                        >
                            {pagedParticipants.map((member, index) => {
                                const hasVideo = member.isLocal
                                    ? isVideoOn
                                    : !!member.stream && member.videoOn !== false;
                                const isSpeaking = activeSpeakers.includes(member.realUserId);
                                const isPinned = pinnedId === member.realUserId || pinnedId === member.id;

                                return (
                                    <div
                                        key={`${member.id}-${index}`}
                                        className={`relative w-full h-full min-w-0 min-h-0 rounded-[16px] sm:rounded-[20px] overflow-hidden bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-all duration-200 flex items-center justify-center group ${
                                            isSpeaking
                                                ? "ring-2 ring-[#0066cc] border-transparent scale-[1.005] z-10"
                                                : "border border-[#e0e0e0] hover:border-[#cccccc]"
                                        }`}
                                    >
                                        {/* INJECT LIVE VIDEO OR ORIGINAL INITIALS */}
                                        {hasVideo ? (
                                            <ParticipantVideo
                                                isLocal={member.isLocal}
                                                localVideoRef={localVideoRef}
                                                stream={member.stream}
                                                isVideoOn={hasVideo}
                                            />
                                        ) : (
                                            <>
                                                <div className="absolute inset-0 bg-[#fafafc] z-0" />
                                                <div className="absolute inset-0 flex items-center justify-center z-10">
                                                    <div
                                                        className={`w-16 h-16 rounded-full flex items-center justify-center font-semibold text-2xl shadow-xs border ${getParticipantTheme(
                                                            index
                                                        )}`}
                                                    >
                                                        <span className="tracking-[-0.28px]">
                                                            {getParticipantInitials(member.name)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {/* MIC OFF BADGE */}
                                        {!member.micOn && (
                                            <div className="absolute top-2.5 right-2.5 bg-[#ff3b30]/95 backdrop-blur-md text-white rounded-full px-2 py-0.5 z-20 shadow-sm border border-white/20 flex items-center gap-1 animate-badge-in">
                                                <MicOff size={11} strokeWidth={2.2} />
                                                <span className="text-[10px] font-semibold tracking-tight">Muted</span>
                                            </div>
                                        )}

                                        {/* HAND RAISED BADGE */}
                                        {handRaisedUsers[member.realUserId] && (
                                            <div className="absolute top-2.5 left-2.5 bg-[#ff9500] text-white rounded-full px-2.5 py-0.5 z-20 shadow-md ring-2 ring-white/80 flex items-center gap-1.5 animate-badge-in">
                                                <HandRaiseIcon size={12} className="animate-hand-wave" />
                                                <span className="text-[10px] font-semibold tracking-tight">Hand Raised</span>
                                            </div>
                                        )}

                                        {/* EMOJI REACTION POPUP */}
                                        {activeReactions[member.realUserId] && (
                                            <>
                                                <div className="absolute inset-0 z-[100] pointer-events-none flex justify-center w-full h-full items-center">
                                                    <span className="drop-shadow-xl animate-emoji-float inline-flex">
                                                        <ReactionIcon emoji={activeReactions[member.realUserId]} size={48} />
                                                    </span>
                                                </div>
                                                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                                                    <div className="bg-[#1d1d1f]/75 backdrop-blur-md px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                                                        <ReactionIcon emoji={activeReactions[member.realUserId]} size={16} />
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {/* APPLE FROSTED NAME PILL */}
                                        <div className="absolute bottom-2.5 left-2.5 z-20 pointer-events-none">
                                            <div className="bg-[#1d1d1f]/75 backdrop-blur-[16px] px-2.5 py-1 rounded-full border border-white/10 shadow-xs flex items-center gap-1.5">
                                                <p className="text-white text-[12px] font-medium tracking-[-0.12px] truncate max-w-[120px] sm:max-w-[160px]">
                                                    {member.name}
                                                </p>
                                            </div>
                                        </div>

                                        {/* HOVER ACTIONS: PIN, ADMIN MUTE & LOWER HAND */}
                                        <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {/* Pin Button */}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isPinned) {
                                                        onUnpin?.();
                                                    } else {
                                                        onPinParticipant?.(member.realUserId, "self");
                                                    }
                                                }}
                                                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs ${
                                                    isPinned
                                                        ? "bg-[#0066cc] text-white"
                                                        : "bg-white/90 hover:bg-white text-[#1d1d1f] border border-[#e0e0e0]"
                                                }`}
                                                title={isPinned ? "Unpin participant" : "Pin to desk"}
                                            >
                                                <Pin size={12} className={isPinned ? "rotate-45" : ""} />
                                            </button>

                                            {/* Admin Lower Hand Button */}
                                            {isAdmin && !member.isLocal && handRaisedUsers[member.realUserId] && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onLowerHand?.(member.realUserId, member.name);
                                                    }}
                                                    className="w-7 h-7 rounded-full bg-[#ff9500] hover:bg-[#e68600] text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                                                    title={`Lower ${member.name}'s hand`}
                                                >
                                                    <HandRaiseIcon size={12} />
                                                </button>
                                            )}

                                            {/* Admin Mute Button */}
                                            {isAdmin && !member.isLocal && member.micOn && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onMuteParticipant?.(member.realUserId, member.name);
                                                    }}
                                                    className="w-7 h-7 rounded-full bg-[#ff3b30] hover:bg-[#ff453a] text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                                                    title={`Mute ${member.name}`}
                                                >
                                                    <MicOff size={12} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* FLOATING OVERLAP SLIDE PAGINATION BAR (DESKTOP ONLY - OVERLAPS ON THE GRID) */}
                    {!isMobile && totalPages > 1 && !pinnedParticipant && (
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-auto select-none animate-fade-in">
                            <div className="bg-white/90 hover:bg-white/98 backdrop-blur-[20px] border border-[#e0e0e0]/80 shadow-[0_4px_24px_rgba(0,0,0,0.12)] px-3.5 py-1.5 rounded-full flex items-center gap-2 transition-all">
                                <button
                                    type="button"
                                    disabled={currentPage === 0}
                                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer ${
                                        currentPage === 0
                                            ? "opacity-30 cursor-not-allowed text-[#7a7a7a]"
                                            : "hover:bg-[#f5f5f7] text-[#1d1d1f]"
                                    }`}
                                    title="Previous slide"
                                >
                                    <ChevronLeft size={15} />
                                </button>

                                {/* Slide Dots */}
                                <div className="flex items-center gap-1.5 px-1">
                                    {Array.from({ length: totalPages }).map((_, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setCurrentPage(idx)}
                                            className={`transition-all duration-300 rounded-full cursor-pointer ${
                                                currentPage === idx
                                                    ? "w-4 h-2 bg-[#0066cc]"
                                                    : "w-2 h-2 bg-[#d2d2d7] hover:bg-[#86868b]"
                                            }`}
                                            title={`Slide ${idx + 1}`}
                                        />
                                    ))}
                                </div>

                                <span className="text-[12px] font-semibold text-[#1d1d1f] tracking-[-0.22px] min-w-[38px] text-center">
                                    {currentPage + 1} / {totalPages}
                                </span>

                                <button
                                    type="button"
                                    disabled={currentPage === totalPages - 1}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer ${
                                        currentPage === totalPages - 1
                                            ? "opacity-30 cursor-not-allowed text-[#7a7a7a]"
                                            : "hover:bg-[#f5f5f7] text-[#1d1d1f]"
                                    }`}
                                    title="Next slide"
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VideoStage;
