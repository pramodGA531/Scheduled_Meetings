import { useState, useEffect } from "react";
import SessionCard from "./SessionCard";
import CreateHuddle from "./CreateHuddle";
import ScheduledMeetings from "./ScheduledMeetings";
import MiniCalendar from "../calender/MiniCalendar";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { SlidersHorizontal, Check, Trash2, Video } from "lucide-react";
import TranscriptModal from "@/components/chat/TranscriptModal";
import AISummaryCard from "@/components/chat/AISummaryCard";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { microserviceApi, getCurrentUser } from "@/services/api";

const TABS = ["Ongoing", "Scheduled", "Completed"];

export default function HuddlePage() {
  const [activeTab, setActiveTab] = useState("Ongoing");
  const [ongoingFilter, setOngoingFilter] = useState("All");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [selectedMeetings, setSelectedMeetings] = useState(new Set());
  const [selectedTranscriptSession, setSelectedTranscriptSession] = useState(null);
  const [showSummary, setShowSummary] = useState(false);
  const [dbMeetings, setDbMeetings] = useState([]);

  const location = useLocation();
  const navigate = useNavigate();
  const [dismissedThankYou, setDismissedThankYou] = useState(false);
  const showThankYouDialog = Boolean(location.state?.showThankYouDialog) && !dismissedThankYou;

  const handleToggleSelect = (id) => {
    setSelectedMeetings((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedMeetings(new Set());
  };

  const handleDeleteSelected = async () => {
    if (selectedMeetings.size === 0) return;

    if (!window.confirm(`Delete ${selectedMeetings.size} selected instant meeting(s)?`)) {
      return;
    }

    try {
      const res = await microserviceApi.delete("/api/meetings/", {
        data: {
          meeting_ids: Array.from(selectedMeetings),
        },
      });

      if (res.status === 200) {
        toast.success(res.data?.message || "Meetings deleted");
        setSelectedMeetings(new Set());
        setRefreshTrigger((prev) => prev + 1);
      } else {
        toast.error("Failed to delete meetings");
      }
    } catch (err) {
      console.error("Error deleting meetings", err);
      toast.error("Error deleting meetings");
    }
  };

  useEffect(() => {
    const fetchDbMeetings = async () => {
      try {
        const email = getCurrentUser().email;
        const params = {};
        if (email) {
          params["email"] = email;
        }
        const res = await microserviceApi.get("/api/meetings/", { params });
        if (res.data) {
          setDbMeetings(res.data);
        }
      } catch (err) {
        console.error("Failed to fetch meetings in HuddlePage", err);
      }
    };
    fetchDbMeetings();
  }, [refreshTrigger]);

  useEffect(() => {
    if (!sessionStorage.getItem("instant_meeting_cutoff")) {
      sessionStorage.setItem("instant_meeting_cutoff", new Date().toISOString());
    }
  }, []);

  const ongoingDbSessions = dbMeetings
    .filter((m) => {
      const userEmail = getCurrentUser().email;
      const cutoff = sessionStorage.getItem("instant_meeting_cutoff");

      const isInstant = m.title === "Instant Huddle";
      const isNewInstant = isInstant && (!cutoff || (m.created_at && new Date(m.created_at) >= new Date(cutoff)));

      const isInstantOngoing =
        isInstant &&
        isNewInstant &&
        !m.is_completed &&
        m.created_by_email?.toLowerCase() === userEmail?.toLowerCase();
      const isScheduledOngoing = m.title !== "Instant Huddle" && m.is_ongoing && m.db_status !== "completed";
      return isInstantOngoing || isScheduledOngoing;
    })
    .map((m) => ({
      id: m.id,
      project: m.company ? m.company.toUpperCase() : "HUDDLE",
      title: m.title,
      description: m.description || (m.title === "Instant Huddle" ? "Quick instant meeting." : "Active scheduled huddle."),
      time: m.is_ongoing ? "Live now" : "Ready to join",
      participants: m.active_participants_count || m.participants?.length || 0,
      status: "Ongoing",
      link: m.link,
      isDatabase: true,
    }));

  const completedDbSessions = dbMeetings
    .filter((m) => m.is_completed)
    .map((m) => ({
      id: m.id,
      project: m.company ? m.company.toUpperCase() : "HUDDLE",
      title: m.title,
      description: m.description || "Completed huddle session.",
      time: m.datetime ? new Date(m.datetime).toLocaleDateString() : "Ended",
      participants: m.participants?.length || 0,
      status: "Completed",
      link: m.link,
      isDatabase: true,
    }));

  const dbItems = activeTab === "Ongoing" ? ongoingDbSessions : (activeTab === "Completed" ? completedDbSessions : []);

  let filteredSessions = dbItems;
  if (activeTab === "Ongoing") {
    if (ongoingFilter === "Instant") {
      filteredSessions = filteredSessions.filter((s) => s.title === "Instant Huddle" || s.title === "Instant Meeting");
    } else if (ongoingFilter === "Scheduled") {
      filteredSessions = filteredSessions.filter((s) => s.title !== "Instant Huddle" && s.title !== "Instant Meeting");
    }
  }

  return (
    <div className="flex flex-col xl:flex-row w-full h-full overflow-y-auto xl:overflow-hidden bg-white">
      {/* Main Workspace */}
      <main className="flex flex-col flex-grow bg-white px-5 py-6 sm:px-8 sm:py-8 xl:overflow-y-auto shrink-0 xl:shrink">
        <div className="max-w-4xl w-full mx-auto">
          {/* Header */}
          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Huddle
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Manage your workspace, active rooms, and upcoming sessions.
            </p>
          </header>

          {/* Tabs & Actions */}
          <div className="flex items-center justify-between mb-5 border-b border-slate-200/80">
            <div className="flex gap-6">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  className={`text-sm font-medium pb-3 relative transition-colors cursor-pointer ${
                    activeTab === tab
                      ? "text-[#162B66]"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab}
                  {activeTab === tab && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#162B66] rounded-full" />
                  )}
                </button>
              ))}
            </div>

            {activeTab === "Ongoing" ? (
              <div className="flex items-center gap-2 pb-2">
                <button
                  onClick={handleDeleteSelected}
                  disabled={selectedMeetings.size === 0}
                  className={`flex items-center justify-center h-8 w-8 rounded-lg border transition-colors ${
                    selectedMeetings.size > 0
                      ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 cursor-pointer"
                      : "bg-slate-50 text-slate-300 border-slate-200/70 cursor-not-allowed"
                  }`}
                  title="Delete selected instant meetings"
                >
                  <Trash2 className="size-3.5" />
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="text-xs text-slate-600 hover:text-slate-900 hover:border-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors border border-slate-200 px-3 h-8 rounded-lg bg-white font-medium">
                      <SlidersHorizontal className="size-3.5 text-slate-500" />
                      <span>Filter</span>
                      {ongoingFilter !== "All" && (
                        <span className="text-[11px] bg-slate-100 text-[#162B66] px-1.5 py-0.5 rounded font-semibold ml-0.5">
                          {ongoingFilter}
                        </span>
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-50">
                    <DropdownMenuItem
                      onClick={() => setOngoingFilter("All")}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-slate-50 text-xs font-medium text-slate-700 outline-none"
                    >
                      <span>All ongoing</span>
                      {ongoingFilter === "All" && <Check className="size-3.5 text-[#162B66]" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setOngoingFilter("Instant")}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-slate-50 text-xs font-medium text-slate-700 outline-none"
                    >
                      <span>Instant only</span>
                      {ongoingFilter === "Instant" && <Check className="size-3.5 text-[#162B66]" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setOngoingFilter("Scheduled")}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-slate-50 text-xs font-medium text-slate-700 outline-none"
                    >
                      <span>Scheduled only</span>
                      {ongoingFilter === "Scheduled" && <Check className="size-3.5 text-[#162B66]" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <div className="pb-2">
                <button
                  disabled
                  className="text-xs text-slate-400 flex items-center gap-1.5 border border-slate-200/70 px-3 h-8 rounded-lg bg-slate-50/70 cursor-not-allowed font-medium"
                >
                  <SlidersHorizontal className="size-3.5 text-slate-400" />
                  <span>Filter</span>
                </button>
              </div>
            )}
          </div>

          {/* Session List */}
          <div>
            {activeTab === "Scheduled" ? (
              <ScheduledMeetings refreshTrigger={refreshTrigger} />
            ) : filteredSessions.length > 0 ? (
              <div className="flex flex-col gap-3">
                {filteredSessions.map((s) => {
                  const isInstant = s.title === "Instant Huddle" || s.title === "Instant Meeting";
                  return (
                    <SessionCard
                      key={s.id}
                      session={s}
                      onOpenTranscript={(sessionObj) => setSelectedTranscriptSession(sessionObj || s)}
                      onOpenSummary={() => setShowSummary(true)}
                      onRefresh={() => setRefreshTrigger((prev) => prev + 1)}
                      isSelected={selectedMeetings.has(s.id)}
                      onToggleSelect={isInstant && activeTab !== "Completed" ? () => handleToggleSelect(s.id) : undefined}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 bg-[#F7F8FA]/50 text-center">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-400 mb-3 shadow-xs">
                  <Video className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  No {activeTab.toLowerCase()} sessions
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Start an instant huddle or schedule one from the right panel.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Right Rail */}
      <aside className="w-full xl:w-[400px] xl:max-w-[400px] bg-[#F7F8FA] xl:border-l border-t xl:border-t-0 border-slate-200/80 p-4 sm:p-5 flex flex-col gap-4 shrink-0">
        <CreateHuddle />
        <MiniCalendar />
      </aside>

      <Dialog open={showThankYouDialog} onOpenChange={(open) => { if (!open) setDismissedThankYou(true); }}>
        <DialogContent className="w-[460px] max-w-[92vw] p-6 bg-white border border-slate-200 rounded-2xl shadow-xl">
          <h2 className="text-lg font-semibold text-slate-900 mb-1.5">
            Thank you for joining
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            Your huddle has ended. Would you like to join another session?
          </p>
          <div className="flex gap-2.5 justify-end">
            <Button
              variant="outline"
              className="border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl cursor-pointer"
              onClick={() => setDismissedThankYou(true)}
            >
              Leave
            </Button>
            <Button
              className="bg-[#162B66] hover:bg-[#1E3A8A] text-white rounded-xl cursor-pointer"
              onClick={() => {
                setDismissedThankYou(true);
                navigate("/meeting");
              }}
            >
              Join Again
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {selectedTranscriptSession && (
        <TranscriptModal
          session={selectedTranscriptSession}
          closeTranscript={() => setSelectedTranscriptSession(null)}
        />
      )}
      {showSummary && (
        <AISummaryCard closeCard={() => setShowSummary(false)} />
      )}
    </div>
  );
}
