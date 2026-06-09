import type {
  Room as LiveKitRoom,
  Track as LiveKitTrack,
  LocalParticipant,
  Participant,
} from "livekit-client";
import { LoaderCircle, Mic, MicOff, PhoneOff, Users, Video, VideoOff } from "lucide-react";
import type { MutableRefObject, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { MessageCallSession } from "../../types/platform";

interface CallStudioProps {
  session: MessageCallSession;
  participantLabel: string;
  onEndCall: () => Promise<void>;
}

type CallStatus = "connecting" | "connected" | "error";

interface MediaTrackView {
  id: string;
  participantId: string;
  participantName: string;
  kind: "audio" | "video";
  isLocal: boolean;
  track: LiveKitTrack;
}

function collectTrackViews(room: LiveKitRoom, fallbackName: string): MediaTrackView[] {
  const items: MediaTrackView[] = [];

  const pushTracks = (participant: Participant | LocalParticipant, isLocal: boolean) => {
    for (const publication of participant.trackPublications.values()) {
      if (!publication.track) {
        continue;
      }

      const kind = publication.track.kind;
      if (kind !== "audio" && kind !== "video") {
        continue;
      }

      items.push({
        id: `${participant.identity}:${publication.trackSid}:${kind}`,
        participantId: participant.identity,
        participantName: participant.name || (isLocal ? fallbackName : participant.identity),
        kind,
        isLocal,
        track: publication.track,
      });
    }
  };

  pushTracks(room.localParticipant, true);
  for (const participant of room.remoteParticipants.values()) {
    pushTracks(participant, false);
  }

  return items;
}

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const getUnavailableMessage = (session: MessageCallSession) => {
  if (session.join_token && session.server_url) {
    return null;
  }

  return "LiveKit is not available for this call session in the current environment.";
};

async function configureLocalMedia(room: LiveKitRoom, mode: MessageCallSession["mode"]) {
  await room.localParticipant.setMicrophoneEnabled(true);
  await room.localParticipant.setCameraEnabled(mode === "video");
}

function splitMediaTracks(mediaTracks: MediaTrackView[]) {
  return {
    videoTracks: mediaTracks.filter((item) => item.kind === "video"),
    audioTracks: mediaTracks.filter((item) => item.kind === "audio"),
  };
}

function runCallAction(action: () => Promise<void>) {
  action().catch((error) => {
    toast.error(getErrorMessage(error, "Unable to update the call."));
  });
}

interface CallRoomConnectionOptions {
  session: MessageCallSession;
  participantLabel: string;
  isActive: () => boolean;
  onStatusChange: (status: CallStatus) => void;
  onErrorMessage: (message: string | null) => void;
  onMediaTracks: (tracks: MediaTrackView[]) => void;
  onRemoteParticipantCount: (count: number) => void;
  onMicrophoneEnabled: (enabled: boolean) => void;
  onCameraEnabled: (enabled: boolean) => void;
}

async function connectLiveKitRoom({
  session,
  participantLabel,
  isActive,
  onStatusChange,
  onErrorMessage,
  onMediaTracks,
  onRemoteParticipantCount,
  onMicrophoneEnabled,
  onCameraEnabled,
}: CallRoomConnectionOptions): Promise<LiveKitRoom | null> {
  const joinToken = session.join_token;
  const serverUrl = session.server_url;
  if (!(joinToken && serverUrl)) {
    onStatusChange("error");
    onErrorMessage(getUnavailableMessage(session));
    return null;
  }

  try {
    const livekit = await import("livekit-client");
    const room = new livekit.Room({ adaptiveStream: true, dynacast: true });
    const refreshPresence = () => {
      if (!isActive()) {
        return;
      }
      onRemoteParticipantCount(room.remoteParticipants.size);
      onMediaTracks(collectTrackViews(room, participantLabel));
    };

    bindRoomEvents(livekit.RoomEvent, room, refreshPresence, () => {
      if (!isActive()) {
        return;
      }
      onStatusChange("error");
      onErrorMessage("The call disconnected.");
    });

    await room.connect(serverUrl, joinToken, { autoSubscribe: true });
    await configureLocalMedia(room, session.mode);

    if (!isActive()) {
      room.disconnect();
      return null;
    }

    onMicrophoneEnabled(true);
    onCameraEnabled(session.mode === "video");
    onStatusChange("connected");
    onErrorMessage(null);
    refreshPresence();
    return room;
  } catch (error) {
    if (!isActive()) {
      return null;
    }
    onStatusChange("error");
    onErrorMessage(getErrorMessage(error, "Unable to connect to the LiveKit room."));
    return null;
  }
}

function bindRoomEvents(
  roomEvent: typeof import("livekit-client").RoomEvent,
  room: LiveKitRoom,
  refreshPresence: () => void,
  handleDisconnected: () => void,
) {
  const presenceEvents = [
    roomEvent.ParticipantConnected,
    roomEvent.ParticipantDisconnected,
    roomEvent.TrackSubscribed,
    roomEvent.TrackUnsubscribed,
    roomEvent.LocalTrackPublished,
    roomEvent.LocalTrackUnpublished,
  ];

  for (const event of presenceEvents) {
    room.on(event, refreshPresence);
  }
  room.on(roomEvent.Disconnected, handleDisconnected);
}

function useCallRoom({
  session,
  participantLabel,
  roomRef,
  setStatus,
  setErrorMessage,
  setMediaTracks,
  setRemoteParticipantCount,
  setMicrophoneEnabled,
  setCameraEnabled,
}: {
  session: MessageCallSession;
  participantLabel: string;
  roomRef: MutableRefObject<LiveKitRoom | null>;
  setStatus: (status: CallStatus) => void;
  setErrorMessage: (message: string | null) => void;
  setMediaTracks: (tracks: MediaTrackView[]) => void;
  setRemoteParticipantCount: (count: number) => void;
  setMicrophoneEnabled: (enabled: boolean) => void;
  setCameraEnabled: (enabled: boolean) => void;
}) {
  useEffect(() => {
    let isActive = true;
    setStatus("connecting");
    setErrorMessage(null);

    connectLiveKitRoom({
      session,
      participantLabel,
      isActive: () => isActive,
      onStatusChange: setStatus,
      onErrorMessage: setErrorMessage,
      onMediaTracks: setMediaTracks,
      onRemoteParticipantCount: setRemoteParticipantCount,
      onMicrophoneEnabled: setMicrophoneEnabled,
      onCameraEnabled: setCameraEnabled,
    })
      .then((room) => {
        if (isActive) {
          roomRef.current = room;
          return;
        }
        room?.disconnect();
      })
      .catch((error) => {
        if (!isActive) {
          return;
        }
        setStatus("error");
        setErrorMessage(getErrorMessage(error, "Unable to connect to the LiveKit room."));
      });

    return () => {
      isActive = false;
      roomRef.current?.disconnect();
      roomRef.current = null;
      setMediaTracks([]);
      setRemoteParticipantCount(0);
    };
  }, [
    participantLabel,
    roomRef,
    session,
    setCameraEnabled,
    setErrorMessage,
    setMediaTracks,
    setMicrophoneEnabled,
    setRemoteParticipantCount,
    setStatus,
  ]);
}

export default function CallStudio({ session, participantLabel, onEndCall }: CallStudioProps) {
  const controller = useCallStudioController({ session, participantLabel, onEndCall });

  return <CallStudioView session={session} participantLabel={participantLabel} {...controller} />;
}

function useCallStudioController({ session, participantLabel, onEndCall }: CallStudioProps) {
  const roomRef = useRef<LiveKitRoom | null>(null);
  const [status, setStatus] = useState<CallStatus>("connecting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mediaTracks, setMediaTracks] = useState<MediaTrackView[]>([]);
  const [remoteParticipantCount, setRemoteParticipantCount] = useState(0);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(session.mode === "video");
  const [endingCall, setEndingCall] = useState(false);

  const { videoTracks, audioTracks } = useMemo(() => splitMediaTracks(mediaTracks), [mediaTracks]);

  useCallRoom({
    session,
    participantLabel,
    roomRef,
    setStatus,
    setErrorMessage,
    setMediaTracks,
    setRemoteParticipantCount,
    setMicrophoneEnabled,
    setCameraEnabled,
  });

  const actions = useCallActions({
    roomRef,
    sessionMode: session.mode,
    microphoneEnabled,
    cameraEnabled,
    setMicrophoneEnabled,
    setCameraEnabled,
    setEndingCall,
    onEndCall,
  });

  return {
    status,
    errorMessage,
    videoTracks,
    audioTracks,
    remoteParticipantCount,
    microphoneEnabled,
    cameraEnabled,
    endingCall,
    ...actions,
  };
}

function useCallActions({
  roomRef,
  sessionMode,
  microphoneEnabled,
  cameraEnabled,
  setMicrophoneEnabled,
  setCameraEnabled,
  setEndingCall,
  onEndCall,
}: {
  roomRef: MutableRefObject<LiveKitRoom | null>;
  sessionMode: MessageCallSession["mode"];
  microphoneEnabled: boolean;
  cameraEnabled: boolean;
  setMicrophoneEnabled: (enabled: boolean) => void;
  setCameraEnabled: (enabled: boolean) => void;
  setEndingCall: (ending: boolean) => void;
  onEndCall: () => Promise<void>;
}) {
  const toggleMicrophone = async () => {
    const room = roomRef.current;
    if (!room) {
      return;
    }

    const next = !microphoneEnabled;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicrophoneEnabled(next);
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room || sessionMode !== "video") {
      return;
    }

    const next = !cameraEnabled;
    await room.localParticipant.setCameraEnabled(next);
    setCameraEnabled(next);
  };

  const handleEndCall = async () => {
    setEndingCall(true);
    try {
      await onEndCall();
      roomRef.current?.disconnect();
    } finally {
      setEndingCall(false);
    }
  };

  return {
    onToggleMicrophone: () => runCallAction(toggleMicrophone),
    onToggleCamera: () => runCallAction(toggleCamera),
    onEndCall: () => runCallAction(handleEndCall),
  };
}

interface CallStudioViewProps {
  session: MessageCallSession;
  participantLabel: string;
  status: CallStatus;
  errorMessage: string | null;
  videoTracks: MediaTrackView[];
  audioTracks: MediaTrackView[];
  remoteParticipantCount: number;
  microphoneEnabled: boolean;
  cameraEnabled: boolean;
  endingCall: boolean;
  onToggleMicrophone: () => void;
  onToggleCamera: () => void;
  onEndCall: () => void;
}

function CallStudioView(props: CallStudioViewProps) {
  return (
    <div className="rounded-[1.75rem] border border-cyan-200/40 bg-slate-950 p-4 text-white shadow-[0_18px_50px_rgba(8,15,23,0.28)]">
      <CallHeader {...props} />
      <CallConnectionNotice status={props.status} errorMessage={props.errorMessage} />
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr,0.8fr]">
        <VideoTrackPanel videoTracks={props.videoTracks} mode={props.session.mode} />
        <CallSidebar {...props} />
      </div>
      <div className="hidden">
        {props.audioTracks.map((track) => (
          <MediaTrackAudio key={track.id} track={track} />
        ))}
      </div>
    </div>
  );
}

function CallHeader({
  session,
  participantLabel,
  status,
  remoteParticipantCount,
  microphoneEnabled,
  cameraEnabled,
  endingCall,
  onToggleMicrophone,
  onToggleCamera,
  onEndCall,
}: CallStudioViewProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="text-[11px] font-black uppercase tracking-[0.18em] text-cyan-200">
          Live call
        </div>
        <h3 className="mt-2 text-lg font-black text-white">
          {session.mode === "video" ? "Video room" : "Audio room"}
        </h3>
        <p className="mt-1 text-sm text-slate-300">
          {session.initiated_by_name || participantLabel} / {remoteParticipantCount} remote
          participant{remoteParticipantCount === 1 ? "" : "s"}
        </p>
      </div>
      <CallControls
        mode={session.mode}
        status={status}
        microphoneEnabled={microphoneEnabled}
        cameraEnabled={cameraEnabled}
        endingCall={endingCall}
        onToggleMicrophone={onToggleMicrophone}
        onToggleCamera={onToggleCamera}
        onEndCall={onEndCall}
      />
    </div>
  );
}

function CallControls({
  mode,
  status,
  microphoneEnabled,
  cameraEnabled,
  endingCall,
  onToggleMicrophone,
  onToggleCamera,
  onEndCall,
}: {
  mode: MessageCallSession["mode"];
  status: CallStatus;
  microphoneEnabled: boolean;
  cameraEnabled: boolean;
  endingCall: boolean;
  onToggleMicrophone: () => void;
  onToggleCamera: () => void;
  onEndCall: () => void;
}) {
  const canControlMedia = status === "connected";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-200">
        {status}
      </span>
      <MediaToggleButton
        label={microphoneEnabled ? "Mute microphone" : "Unmute microphone"}
        disabled={!canControlMedia}
        onClick={onToggleMicrophone}
        icon={microphoneEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      />
      {mode === "video" ? (
        <MediaToggleButton
          label={cameraEnabled ? "Disable camera" : "Enable camera"}
          disabled={!canControlMedia}
          onClick={onToggleCamera}
          icon={cameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        />
      ) : null}
      <button
        type="button"
        onClick={onEndCall}
        disabled={endingCall}
        className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:opacity-60"
      >
        <PhoneOff className="h-4 w-4" aria-hidden="true" />
        {endingCall ? "Ending..." : "End call"}
      </button>
    </div>
  );
}

function MediaToggleButton({
  label,
  disabled,
  onClick,
  icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10 disabled:opacity-50"
      aria-label={label}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

function CallConnectionNotice({
  status,
  errorMessage,
}: {
  status: CallStatus;
  errorMessage: string | null;
}) {
  if (status === "connecting") {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        Connecting to the LiveKit room...
      </div>
    );
  }

  if (!errorMessage) {
    return null;
  }

  return (
    <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">
      {errorMessage}
    </div>
  );
}

function VideoTrackPanel({
  videoTracks,
  mode,
}: {
  videoTracks: MediaTrackView[];
  mode: MessageCallSession["mode"];
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {videoTracks.length > 0 ? (
        videoTracks.map((track) => <MediaTrackTile key={track.id} track={track} />)
      ) : (
        <EmptyVideoPanel mode={mode} />
      )}
    </div>
  );
}

function EmptyVideoPanel({ mode }: { mode: MessageCallSession["mode"] }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-white/10 bg-white/5 p-6 text-center">
      <Video className="h-8 w-8 text-cyan-200" aria-hidden="true" />
      <div className="mt-3 text-sm font-semibold text-white">
        {mode === "video" ? "Camera feed will appear here" : "Audio call in progress"}
      </div>
      <div className="mt-2 text-sm text-slate-300">
        {mode === "video"
          ? "Once video tracks are published, the room preview appears in this panel."
          : "Microphone transport is live even though this room does not publish video."}
      </div>
    </div>
  );
}

function CallSidebar({
  session,
  remoteParticipantCount,
  audioTracks,
  videoTracks,
  microphoneEnabled,
  cameraEnabled,
}: CallStudioViewProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Users className="h-4 w-4 text-cyan-200" aria-hidden="true" />
          Room status
        </div>
        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <div>Room: {session.room_name}</div>
          <div>Mode: {session.mode}</div>
          <div>Status: {session.status}</div>
          <div>Remote participants: {remoteParticipantCount}</div>
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
        <div className="text-sm font-semibold text-white">Published tracks</div>
        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <div>Audio tracks: {audioTracks.length}</div>
          <div>Video tracks: {videoTracks.length}</div>
          <div>Microphone: {microphoneEnabled ? "enabled" : "muted"}</div>
          {session.mode === "video" ? <div>Camera: {cameraEnabled ? "enabled" : "off"}</div> : null}
        </div>
      </div>
    </div>
  );
}

function MediaTrackTile({ track }: { track: MediaTrackView }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const attachedElement = track.track.attach() as HTMLVideoElement;
    attachedElement.autoplay = true;
    attachedElement.playsInline = true;
    attachedElement.muted = track.isLocal;
    attachedElement.classList.add(
      "h-full",
      "w-full",
      "rounded-[1.35rem]",
      "object-cover",
      "bg-slate-900",
    );
    containerRef.current?.appendChild(attachedElement);

    return () => {
      track.track.detach(attachedElement);
      attachedElement.remove();
    };
  }, [track]);

  return (
    <div className="relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-slate-900">
      <div ref={containerRef} className="min-h-52 bg-slate-900" />
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-full bg-slate-950/75 px-3 py-2 text-xs text-slate-100 backdrop-blur">
        <span>{track.participantName}</span>
        <span>{track.isLocal ? "You" : track.kind}</span>
      </div>
    </div>
  );
}

function MediaTrackAudio({ track }: { track: MediaTrackView }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const attachedElement = track.track.attach() as HTMLAudioElement;
    attachedElement.autoplay = true;
    attachedElement.muted = track.isLocal;
    containerRef.current?.appendChild(attachedElement);

    return () => {
      track.track.detach(attachedElement);
      attachedElement.remove();
    };
  }, [track]);

  return <div ref={containerRef} />;
}
