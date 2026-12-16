import {
  type AppSnapshot,
  MessageRole,
  BindingState,
  CodedError,
  ConnectorId,
  ConnectorTransport,
  DeviceStatus,
  ErrorCode,
  type EventEnvelope,
  type HistoryRead,
  type SessionChanges,
  type SessionUsage,
  type RateLimit,
  EventType,
  historySchema,
  IntegrationState,
  MAX_DEVICE_SESSIONS,
  ProviderFilterValue,
  NativeRestartState,
  noCapabilities,
  PermissionDecision,
  type Session,
  sessionSchema,
  SessionStatus,
  StatusConfidence,
  SubagentStatus,
  type Target,
  TargetKind,
  AgentProvider,
  type AgentModel,
} from '@protocol';
import { ClaudeHookEvent, ClaudeNotificationType } from '../domain/claude.js';
import { RuntimeEvent, ModelOrigin } from '../domain/runtime.js';
import { boundSnapshotChanges } from '../codex/binding/file-changes.js';
import { currentToolStep, clearCurrentStep } from '../activity/current-step.js';
import {
  type BackfilledSubagent,
  boundSubagentSnapshots,
  mergeBackfilledSubagents,
  recordSubagent,
  subagentActivityStatus,
} from '../activity/subagents.js';
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { SourceAdapter, type Binding, type AdapterRegistry } from '../adapters/registry.js';
import { type UserInputBroker } from '../commands/user-input-broker.js';
import { type PermissionBroker } from '../commands/permission-broker.js';
import { type LocalStore } from './store.js';
import {
  hookSchema,
  type HookEnvelope,
  type MonitorPort,
  type SubagentHistoryPage,
} from '../domain/ports/monitor.js';
import { UnreadMessages } from './unread-messages.js';
import { OfferedImages } from '../files/offered-images.js';

/** Hooks a subagent fires for its own work. With `agent_id` they describe that child, never the parent turn. */
const SUBAGENT_ACTIVITY_HOOKS: readonly ClaudeHookEvent[] = [
  ClaudeHookEvent.PreToolUse,
  ClaudeHookEvent.PostToolUse,
  ClaudeHookEvent.PostToolUseFailure,
  ClaudeHookEvent.Stop,
  ClaudeHookEvent.Notification,
  ClaudeHookEvent.PermissionRequest,
];

interface Options {
  deviceId: string;
  store: LocalStore;
  adapters: AdapterRegistry;
  permissions: PermissionBroker;
  userInputs?: UserInputBroker;
  allowSessionCreation?: boolean;
  /** The local images the agent names in its messages, which the app may open. */
  images?: OfferedImages;
}
export class Monitor extends EventEmitter implements MonitorPort {
  readonly images: OfferedImages;
  private sessions = new Map<string, Session>();
  private bindings = new Map<string, Binding>();
  private subagentHistoryReaders = new Map<
    string,
    { generation: string; read: (request: HistoryRead) => Promise<SubagentHistoryPage> }
  >();
  private restored = new Set<string>();
  private restarting = new Set<string>();
  private retiredNative = new Set<string>();
  private nativeModels = new Set<string>();
  private nativeModelRevisions = new Map<string, number>();
  private transcriptModels = new Map<string, { generation: string; model: string | undefined }>();
  private terminal: AppSnapshot['terminal'] = null;
  private rateLimits: RateLimit[] = [];
  private providerModels = new Map<AgentProvider, AgentModel[]>();
  private projects: string[] = [];
  private jira: boolean | undefined;
  /** Sessions the owner pinned; kept in the store so a pin outlives restarts. */
  private pins: Set<string>;
  /** When the owner hid each session; a hidden session stays out of the lists until a newer message. */
  private hidden: Map<string, number>;
  /** The agent's replies since the owner last read each session. */
  private unread: UnreadMessages;
  selectedId: string | null = null;
  constructor(private options: Options) {
    super();
    this.images = options.images ?? new OfferedImages();
    this.pins = this.options.store.pinnedSessions();
    this.hidden = this.options.store.hiddenSessions();
    this.unread = new UnreadMessages(this.options.store);

    for (const { session: saved } of this.options.store.nativeSessions()) {
      const adapter = this.options.adapters.get(saved.target.connectorId);

      if (
        adapter?.descriptor().transport !== ConnectorTransport.Hooks ||
        adapter.descriptor().kind !== TargetKind.ClaudeCodeCli
      ) {
        continue;
      }

      const session: Session = {
        ...saved,
        nativeRestartState: undefined,
        generation: randomUUID(),
        currentActivity: undefined,
        subagents: saved.subagents?.map((agent) =>
          [SubagentStatus.Queued, SubagentStatus.Running, SubagentStatus.WaitingInput].some(
            (candidateValue) => candidateValue === agent.status,
          )
            ? { ...agent, status: SubagentStatus.Unknown }
            : agent,
        ),
        binding: BindingState.Unverified,
        status: saved.status === SessionStatus.Ended ? SessionStatus.Ended : SessionStatus.Unknown,
        integrationState: IntegrationState.NeedsRestart,
        statusConfidence: StatusConfidence.Inferred,
        capabilities: { ...noCapabilities, observe: true, history: true },
      };

      this.sessions.set(session.id, session);
      this.restored.add(session.id);
    }
  }
  ingestHook(
    raw: HookEnvelope,
    connectorId: string,
    targetOverride?: Target,
    options: { verifiedTerminal?: boolean } = {},
  ): EventEnvelope[] {
    const hook = hookSchema.parse(raw),
      adapter = this.options.adapters.get(connectorId);

    if (!adapter) {
      throw new CodedError(ErrorCode.NOT_FOUND);
    }

    const descriptor = adapter.descriptor();

    if (connectorId === ConnectorId.Native && this.retiredNative.has(hook.session_id)) {
      if (hook.hook_event_name !== ClaudeHookEvent.SessionStart) {
        return [];
      }

      this.retiredNative.delete(hook.session_id);
    }

    const target: Target =
      targetOverride ??
      (descriptor.kind === TargetKind.ClaudeCodeDesktop
        ? {
            kind: TargetKind.ClaudeCodeDesktop,
            deviceId: this.options.deviceId,
            connectorId,
            claudeSessionId: hook.session_id,
          }
        : {
            kind: TargetKind.ClaudeCodeCli,
            deviceId: this.options.deviceId,
            connectorId,
            claudeSessionId: hook.session_id,
          });

    const key = JSON.stringify(target);
    let session = [...this.sessions.values()].find((s) => JSON.stringify(s.target) === key);

    // Another Claude run in this terminal (a nested `claude -p`) ends only itself, never the session bound here.
    if (
      session &&
      hook.hook_event_name === ClaudeHookEvent.SessionEnd &&
      session.claudeSessionId !== hook.session_id
    ) {
      return [];
    }

    const started = hook.hook_event_name === ClaudeHookEvent.SessionStart;
    // A hook from a confirmed terminal proves which session runs there, like a SessionStart seen live.
    const terminal = options.verifiedTerminal === true;

    const managed = [ConnectorTransport.Pty, ConnectorTransport.Cmux].some(
      (candidateValue) => candidateValue === descriptor.transport,
    );

    let attachedNative: Session | undefined;

    if (!session && (started || terminal) && managed) {
      session = [...this.sessions.values()].find(
        (s) =>
          s.target.connectorId === ConnectorId.Native &&
          s.claudeSessionId === hook.session_id &&
          (terminal || s.status === SessionStatus.Ended),
      );

      attachedNative = terminal && !started ? session : undefined;

      if (session) {
        const previous = this.options.adapters.get(ConnectorId.Native);

        if (previous instanceof SourceAdapter) {
          previous.unbind(session.target);
        }

        this.options.store.removeNativeSession(session.id);
        this.restarting.delete(session.id);
        this.retiredNative.add(hook.session_id);

        if (this.retiredNative.size > 100) {
          this.retiredNative.delete(this.retiredNative.values().next().value!);
        }
      }
    }

    if (!session || started || attachedNative) {
      if (session) {
        this.options.permissions.cancelSession(session.id, session.generation);
        this.options.userInputs?.cancelSession(session.id, session.generation);
      }

      if (!session) {
        this.makeRoom();
      }

      const verified = started || terminal;

      session = {
        id: session?.id ?? randomUUID(),
        target,
        ...(session?.title ? { title: session.title } : {}),
        ...(session?.model ? { model: session.model } : {}),
        ...(session?.lastMessageAt !== undefined ? { lastMessageAt: session.lastMessageAt } : {}),
        ...(session?.lastMessageRole ? { lastMessageRole: session.lastMessageRole } : {}),
        ...(session?.subagents && session.claudeSessionId === hook.session_id
          ? { subagents: session.subagents }
          : {}),
        claudeSessionId: hook.session_id,
        generation: randomUUID(),
        // Attached mid-session: keep what the observed session showed; the next hooks correct it.
        status: attachedNative?.status ?? (started && managed ? SessionStatus.Idle : SessionStatus.Unknown),
        binding: verified ? BindingState.Verified : BindingState.Unverified,
        lastEventAt: Date.now(),
        capabilities: {
          ...descriptor.capabilities,
          ...(!verified ? { prompt: false, interrupt: false } : {}),
        },
        integrationState: verified ? IntegrationState.Ready : IntegrationState.NeedsRestart,
        statusConfidence: StatusConfidence.Observed,
      };

      if (!verified) {
        delete session.capabilities.attachments;
      }

      this.sessions.set(session.id, session);
      const binding = { target, generation: session.generation, localProof: randomUUID() };

      this.bindings.set(session.id, binding);

      if (adapter instanceof SourceAdapter) {
        adapter.bind(binding);
      }

      if (started && managed) {
        this.retireEarlier(session);
      }
    }

    if (hook.permission_mode) {
      session.permissionMode = hook.permission_mode;
    }

    if (hook.cwd) {
      session.cwd = hook.cwd;
    }

    if (this.options.allowSessionCreation && session.cwd && session.binding === BindingState.Verified) {
      session.capabilities.createSession = true;
    }

    if (hook.model) {
      session.model = hook.model;
      this.nativeModels.add(session.id);
      this.nativeModelRevisions.set(session.id, this.sessionModelRevision(session.id) + 1);
    }

    if (
      hook.agent_id &&
      [ClaudeHookEvent.SubagentStart, ClaudeHookEvent.SubagentStop].some(
        (candidateValue) => candidateValue === hook.hook_event_name,
      ) &&
      // Untyped internal side agents have no transcript; they are listed only if already known.
      (hook.agent_type || session.subagents?.some((agent) => agent.id === hook.agent_id))
    ) {
      session.subagents = recordSubagent(session.subagents, {
        id: hook.agent_id,
        name: hook.agent_type,
        status:
          hook.hook_event_name === ClaudeHookEvent.SubagentStart
            ? SubagentStatus.Running
            : SubagentStatus.Completed,
      });
    }

    this.restored.delete(session.id);
    session.statusConfidence = StatusConfidence.Observed;
    session.lastEventAt = Date.now();

    if (hook.agent_id && SUBAGENT_ACTIVITY_HOOKS.some((event) => event === hook.hook_event_name)) {
      const previous = session.subagents?.find((agent) => agent.id === hook.agent_id);

      // Only a tool call proves an unseen child is working; other hooks from unknown ids are not listed.
      if (previous || hook.hook_event_name === ClaudeHookEvent.PreToolUse) {
        const status = subagentActivityStatus(hook.hook_event_name, previous?.status);

        session.subagents = recordSubagent(session.subagents, {
          id: hook.agent_id,
          name: hook.agent_type,
          ...(status ? { status } : {}),
        });
      }

      this.persistNative(session, hook.transcript_path);

      const events =
        hook.hook_event_name === ClaudeHookEvent.PermissionRequest
          ? [
              this.publish(session.id, EventType.Permission, {
                status: session.status,
                ...(hook.tool_name ? { toolName: hook.tool_name } : {}),
              }),
            ]
          : [];

      this.emit(RuntimeEvent.Snapshot);

      return events;
    }

    const statuses: Record<string, Session['status']> = {
      [ClaudeHookEvent.UserPromptSubmit]: SessionStatus.Running,
      [ClaudeHookEvent.Stop]: SessionStatus.Idle,
      [ClaudeHookEvent.SessionEnd]: SessionStatus.Ended,
      [ClaudeHookEvent.PermissionRequest]: SessionStatus.WaitingPermission,
    };

    const status = statuses[hook.hook_event_name];

    if (status) {
      session.status = status;
    }

    if (hook.hook_event_name === ClaudeHookEvent.SessionEnd) {
      session.capabilities = { ...session.capabilities, prompt: false, interrupt: false, permission: false };
      delete session.capabilities.attachments;
      this.options.permissions.cancelSession(session.id, session.generation);
      this.options.userInputs?.cancelSession(session.id, session.generation);
    }

    if (
      hook.hook_event_name === ClaudeHookEvent.Notification &&
      hook.notification_type === ClaudeNotificationType.IdlePrompt
    ) {
      session.status = SessionStatus.Idle;
      clearCurrentStep(session);
      this.options.userInputs?.cancelSession(session.id, session.generation);
    }

    if (hook.hook_event_name === ClaudeHookEvent.PreToolUse) {
      session.status = SessionStatus.Running;

      session.currentActivity = currentToolStep(
        hook.tool_use_id ?? hook.tool_name ?? 'tool',
        hook.tool_name ?? '',
      );
    } else if (
      [ClaudeHookEvent.PostToolUse, ClaudeHookEvent.PostToolUseFailure].some(
        (candidateValue) => candidateValue === hook.hook_event_name,
      )
    ) {
      if (session.status === SessionStatus.WaitingInput) {
        session.status = SessionStatus.Running;
      }

      clearCurrentStep(session, hook.tool_use_id ?? hook.tool_name);
    } else if (
      [
        ClaudeHookEvent.UserPromptSubmit,
        ClaudeHookEvent.Stop,
        ClaudeHookEvent.SessionEnd,
        ClaudeHookEvent.PermissionRequest,
      ].some((candidateValue) => candidateValue === hook.hook_event_name)
    ) {
      clearCurrentStep(session);
    }

    const eventTypes = {
      [ClaudeHookEvent.Stop]: EventType.TurnEnd,
      [ClaudeHookEvent.SessionEnd]: EventType.SessionEnd,
      [ClaudeHookEvent.PermissionRequest]: EventType.Permission,
      [ClaudeHookEvent.PreToolUse]: EventType.Tool,
      [ClaudeHookEvent.PostToolUse]: EventType.Tool,
    } as const;

    const type = eventTypes[hook.hook_event_name as keyof typeof eventTypes] ?? EventType.Status;

    this.persistNative(session, hook.transcript_path);

    const event = this.publish(session.id, type, {
      status: session.status,
      ...(hook.tool_name ? { toolName: hook.tool_name } : {}),
    });

    this.emit(RuntimeEvent.Snapshot);

    return [event];
  }
  /** A remote answer releases a child's permission prompt. A local fallback still waits in the terminal. */
  settleSubagentPermission(sessionId: string, agentId: string, decision: PermissionDecision) {
    const session = this.sessions.get(sessionId);

    if (
      !session ||
      decision === PermissionDecision.Local ||
      session.subagents?.find((agent) => agent.id === agentId)?.status !== SubagentStatus.WaitingInput
    ) {
      return;
    }

    session.subagents = recordSubagent(session.subagents, { id: agentId, status: SubagentStatus.Running });
    this.persistNative(session);
  }
  /** Children listed from the session's own transcript directory, merged into the hook-observed list. */
  backfillSubagents(id: string, generation: string, found: readonly BackfilledSubagent[]) {
    const session = this.sessions.get(id);

    if (!session || session.generation !== generation || !session.claudeSessionId) {
      return;
    }

    const merged = mergeBackfilledSubagents(session.subagents, found);

    if (JSON.stringify(merged) === JSON.stringify(session.subagents ?? [])) {
      return;
    }

    session.subagents = merged;
    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);
  }
  /**
   * A restart continues the conversation in a new terminal: its earlier managed sessions end and leave the lists, and
   * the new one keeps their pin. An ended record is not restored when its wrapper registers again.
   * ponytail: the earlier Claude process keeps running; a hook from it updates the ended record again.
   */
  private retireEarlier(current: Session) {
    for (const session of this.sessions.values()) {
      const transport = this.options.adapters.get(session.target.connectorId)?.descriptor().transport;

      if (
        session.id === current.id ||
        session.claudeSessionId !== current.claudeSessionId ||
        session.status === SessionStatus.Ended ||
        ![ConnectorTransport.Pty, ConnectorTransport.Cmux].some((value) => value === transport)
      ) {
        continue;
      }

      session.status = SessionStatus.Ended;
      clearCurrentStep(session);
      this.options.permissions.cancelSession(session.id, session.generation);
      this.options.userInputs?.cancelSession(session.id, session.generation);
      this.persistNative(session);

      if (this.pins.delete(session.id)) {
        this.options.store.setPinned(session.id, false);
        this.pins.add(current.id);
        this.options.store.setPinned(current.id, true);
      }
    }
  }
  private persistNative(session: Session, transcriptPath?: string) {
    if (
      session.target.connectorId === ConnectorId.Native &&
      session.target.kind === TargetKind.ClaudeCodeCli &&
      this.options.adapters.get(ConnectorId.Native)?.descriptor().transport === ConnectorTransport.Hooks
    ) {
      this.options.store.saveNativeSession(session, transcriptPath);
    } else if (
      [ConnectorTransport.Pty, ConnectorTransport.Cmux].some(
        (candidateValue) =>
          candidateValue ===
          (this.options.adapters.get(session.target.connectorId)?.descriptor().transport ?? ''),
      )
    ) {
      this.options.store.saveManagedSession(session, transcriptPath);
    } else {
      this.options.store.saveListedSession(session);
    }
  }
  managedRegistration(
    connectorId: string,
    cmux?: { windowId: string; workspaceId: string; surfaceId: string },
  ) {
    const registration = this.options.store.managedRegistration(connectorId);

    if (!registration) {
      return;
    }

    const target = registration.session.target;

    if (
      cmux
        ? target.kind !== TargetKind.Cmux ||
          target.windowId !== cmux.windowId ||
          target.workspaceId !== cmux.workspaceId ||
          target.surfaceId !== cmux.surfaceId
        : target.kind !== TargetKind.ClaudeCodeCli
    ) {
      return;
    }

    return registration;
  }
  restoreManaged(saved: Session) {
    const adapter = this.options.adapters.resolve(saved.target);

    if (
      !(adapter instanceof SourceAdapter) ||
      ![ConnectorTransport.Pty, ConnectorTransport.Cmux].some(
        (candidateValue) => candidateValue === adapter.descriptor().transport,
      ) ||
      saved.status === SessionStatus.Ended
    ) {
      throw new CodedError(ErrorCode.STALE_SESSION);
    }

    if (!this.sessions.has(saved.id)) {
      this.makeRoom();
    }

    const session: Session = {
      ...saved,
      currentActivity: undefined,
      generation: randomUUID(),
      binding: BindingState.Verified,
      integrationState: IntegrationState.Ready,
      statusConfidence: StatusConfidence.Inferred,
      capabilities: adapter.descriptor().capabilities,
    };

    const binding = { target: session.target, generation: session.generation, localProof: randomUUID() };

    this.sessions.set(session.id, session);
    this.bindings.set(session.id, binding);
    adapter.bind(binding);
    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);
  }
  markNativeStopped(id: string, generation: string) {
    const session = this.sessions.get(id);

    if (!session || session.generation !== generation || session.target.connectorId !== ConnectorId.Native) {
      throw new CodedError(ErrorCode.STALE_SESSION);
    }

    session.status = SessionStatus.Ended;
    clearCurrentStep(session);
    session.capabilities = { ...session.capabilities, restartSession: false };
    this.restarting.add(id);
    this.emit(RuntimeEvent.Snapshot);
  }
  releaseNativeRestart(id: string) {
    this.restarting.delete(id);
  }
  setNativeRestartState(id: string, generation: string, state: NonNullable<Session['nativeRestartState']>) {
    const session = this.sessions.get(id);
    const available = state === NativeRestartState.Available;

    if (
      !session ||
      session.generation !== generation ||
      session.target.connectorId !== ConnectorId.Native ||
      (session.capabilities.restartSession === available && session.nativeRestartState === state)
    ) {
      return;
    }

    session.capabilities.restartSession = available;
    session.nativeRestartState = state;
    this.emit(RuntimeEvent.Snapshot);
  }
  private shown(session: Session) {
    const hiddenAt = this.hidden.get(session.id);

    return hiddenAt === undefined || (session.lastMessageAt ?? 0) > hiddenAt;
  }
  /**
   * The sessions the lists show and the device limit counts: every session but the hidden ones, but a record
   * restored from an earlier run whose conversation now runs live in another session (a terminal, cmux), and but an
   * ended session whose conversation was resumed in another one.
   */
  private visible() {
    const sessions = [...this.sessions.values()];

    const verified = sessions.filter(
      (session) => session.binding === BindingState.Verified && session.claudeSessionId,
    );

    const live = new Set(verified.map((session) => session.claudeSessionId));

    const running = new Set(
      verified
        .filter((session) => session.status !== SessionStatus.Ended)
        .map((session) => session.claudeSessionId),
    );

    return sessions.filter(
      (session) =>
        this.shown(session) &&
        !(
          this.restored.has(session.id) &&
          session.binding === BindingState.Unverified &&
          live.has(session.claudeSessionId)
        ) &&
        !(session.status === SessionStatus.Ended && running.has(session.claudeSessionId)),
    );
  }
  /** Hides a listed session from the lists until its next message; returns whether it changed. */
  hide(id: string, at = Date.now()): boolean {
    const session = this.sessions.get(id);

    if (!session || !this.shown(session)) {
      return false;
    }

    this.options.store.setHidden(id, at);
    this.hidden.set(id, at);

    if (this.selectedId === id) {
      this.selectedId = null;
      this.terminal = null;
    }

    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  canCreateSession() {
    return true;
  }
  private makeRoom() {
    // SessionListLimits bounds snapshots and pages, not discovery or creation.
  }
  addDesktop(session: Session, binding: Binding) {
    const previous = this.sessions.get(session.id);

    if (previous && previous.generation !== session.generation) {
      this.options.userInputs?.cancelSession(previous.id, previous.generation);
    }

    if (!this.sessions.has(session.id)) {
      this.makeRoom();
    }

    if (this.options.allowSessionCreation && session.cwd && session.binding === BindingState.Verified) {
      session.capabilities.createSession = true;
    }

    this.sessions.set(session.id, session);
    this.bindings.set(session.id, binding);
    this.options.store.saveListedSession(session);
    this.emit(RuntimeEvent.Snapshot);
  }
  session(id: string) {
    return this.sessions.get(id);
  }
  /** A known session of any recency: the snapshot lists only the newest, and one just started has no message yet. */
  find(match: (session: Session) => boolean) {
    return [...this.sessions.values()].find(match);
  }
  applyDesktopRead(
    id: string,
    read: { status: Session['status']; canPrompt: boolean; canInterrupt: boolean },
  ) {
    const session = this.sessions.get(id);

    if (!session) {
      return false;
    }

    session.status = read.status;
    session.lastEventAt = Date.now();
    session.capabilities.prompt = read.canPrompt;
    session.capabilities.interrupt = read.canInterrupt;

    return true;
  }
  setSessionActivity(id: string, generation: string, time: number) {
    const session = this.sessions.get(id);

    if (
      !session ||
      session.generation !== generation ||
      !Number.isFinite(time) ||
      time <= 0 ||
      time <= (session.lastMessageAt ?? 0)
    ) {
      return;
    }

    session.lastMessageAt = time;
    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);
  }
  /** Pins or unpins a known session; returns whether it changed. */
  setPinned(id: string, pinned: boolean): boolean {
    if (!this.sessions.has(id) || this.pins.has(id) === pinned) {
      return false;
    }

    this.options.store.setPinned(id, pinned);

    if (pinned) {
      this.pins.add(id);
    } else {
      this.pins.delete(id);
    }

    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  /** Marks a known session read up to a message time; returns whether its unread count changed. */
  markRead(id: string, at: number): boolean {
    if (!this.sessions.has(id) || !this.unread.read(id, at)) {
      return false;
    }

    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  setSessionTitle(id: string, title: string | undefined): boolean {
    const session = this.sessions.get(id);
    const parsed = sessionSchema.shape.title.safeParse(title);

    if (!session || !parsed.success || session.title === parsed.data) {
      return false;
    }

    if (parsed.data === undefined) {
      delete session.title;
    } else {
      session.title = parsed.data;
    }

    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  /** The files a Claude session edited, from its transcript; Codex threads report theirs through their binding. */
  setSessionChanges(id: string, changes: SessionChanges | undefined) {
    const session = this.sessions.get(id);

    if (!session || !changes || JSON.stringify(session.changes) === JSON.stringify(changes)) {
      return;
    }

    session.changes = changes;
    this.emit(RuntimeEvent.Snapshot);
  }
  /** The agents' plan limits, for the session header. */
  /** Whether this Mac reads the owner's Jira board; unset on a Mac that was never configured for one. */
  setJira(configured: boolean) {
    if (this.jira === configured) {
      return;
    }

    this.jira = configured;
    this.emit(RuntimeEvent.Snapshot);
  }
  /** The projects an owner can start a session in without one there yet (a shared machine's projects root). */
  setProjects(paths: string[]) {
    if (JSON.stringify(this.projects) === JSON.stringify(paths)) {
      return;
    }

    this.projects = paths;
    this.emit(RuntimeEvent.Snapshot);
  }
  /** The models the device's own sign-in of an agent offers; replaces that agent's earlier list. */
  setProviderModels(provider: AgentProvider, models: AgentModel[]) {
    const next = new Map(this.providerModels).set(provider, models);

    if (JSON.stringify([...next]) === JSON.stringify([...this.providerModels])) {
      return;
    }

    this.providerModels = next;
    this.emit(RuntimeEvent.Snapshot);
  }
  setRateLimits(limits: RateLimit[]) {
    if (JSON.stringify(this.rateLimits) === JSON.stringify(limits)) {
      return;
    }

    this.rateLimits = limits;
    this.emit(RuntimeEvent.Snapshot);
  }
  /** The owner just created this session from the app: it heads the lists until its first message. */
  markCreated(id: string, at = Date.now()) {
    const session = this.sessions.get(id);

    if (!session || session.createdAt) {
      return;
    }

    session.createdAt = at;
    this.emit(RuntimeEvent.Snapshot);
  }
  /** Tokens, cost and context a session used, from the analytics store. */
  setSessionUsage(id: string, usage: SessionUsage | undefined) {
    const session = this.sessions.get(id);

    if (!session || !usage || JSON.stringify(session.usage) === JSON.stringify(usage)) {
      return;
    }

    session.usage = usage;
    this.emit(RuntimeEvent.Snapshot);
  }
  setPermissionMode(id: string, mode: string) {
    const session = this.sessions.get(id);

    if (!session || session.permissionMode === mode) {
      return;
    }

    session.permissionMode = mode;
    this.emit(RuntimeEvent.Snapshot);
  }
  setSessionEffort(id: string, effort: Session['effort']) {
    const session = this.sessions.get(id);

    if (!session || session.effort === effort) {
      return;
    }

    if (effort) {
      session.effort = effort;
    } else {
      delete session.effort;
    }

    this.emit(RuntimeEvent.Snapshot);
  }
  setSubagents(id: string, agents: Session['subagents']) {
    const session = this.sessions.get(id);
    const parsed = sessionSchema.shape.subagents.safeParse(agents);

    if (!session || !parsed.success || JSON.stringify(session.subagents) === JSON.stringify(parsed.data)) {
      return;
    }

    session.subagents = parsed.data;
    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);
  }
  sessionModelRevision(id: string): number {
    return this.nativeModelRevisions.get(id) ?? 0;
  }
  setSessionModel(
    id: string,
    model: unknown,
    origin: typeof ModelOrigin.Native | typeof ModelOrigin.Transcript = ModelOrigin.Native,
    expectedNativeRevision?: number,
  ): boolean {
    const session = this.sessions.get(id);
    const parsed = sessionSchema.shape.model.safeParse(model);

    if (!session || !parsed.success) {
      return false;
    }

    if (origin === ModelOrigin.Transcript) {
      const previous = this.transcriptModels.get(id);
      const sameGeneration = previous?.generation === session.generation;

      this.transcriptModels.set(id, { generation: session.generation, model: parsed.data });

      if (expectedNativeRevision !== undefined && this.sessionModelRevision(id) !== expectedNativeRevision) {
        return false;
      }

      if (
        (!sameGeneration && this.nativeModels.has(id)) ||
        (sameGeneration && previous.model === parsed.data)
      ) {
        return false;
      }

      this.nativeModels.delete(id);
    } else {
      this.nativeModels.add(id);
      this.nativeModelRevisions.set(id, this.sessionModelRevision(id) + 1);
    }

    if (session.model === parsed.data) {
      return false;
    }

    if (parsed.data === undefined) {
      delete session.model;
    } else {
      session.model = parsed.data;
    }

    this.persistNative(session);
    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  binding(id: string) {
    return this.bindings.get(id);
  }
  registerSubagentHistoryReader(
    id: string,
    generation: string,
    reader: (request: HistoryRead) => Promise<SubagentHistoryPage>,
  ) {
    const registration = { generation, read: reader };

    this.subagentHistoryReaders.set(id, registration);

    return () => {
      if (this.subagentHistoryReaders.get(id) === registration) {
        this.subagentHistoryReaders.delete(id);
      }
    };
  }
  hasSubagentHistory(id: string, generation: string) {
    const session = this.sessions.get(id),
      registration = this.subagentHistoryReaders.get(id);

    return !!(
      session &&
      session.generation === generation &&
      session.binding === BindingState.Verified &&
      session.integrationState === IntegrationState.Ready &&
      registration?.generation === generation
    );
  }
  async readSubagentHistory(request: HistoryRead) {
    const registration = this.subagentHistoryReaders.get(request.sessionId);

    if (!this.hasSubagentHistory(request.sessionId, request.generation) || !registration) {
      throw new CodedError(ErrorCode.SESSION_UNAVAILABLE);
    }

    return registration.read(request);
  }
  findClaude(connectorId: string, claudeSessionId: string) {
    return [...this.sessions.values()].find(
      (s) => s.target.connectorId === connectorId && s.claudeSessionId === claudeSessionId,
    );
  }
  setNativeUserInputPending(id: string, generation: string) {
    const session = this.sessions.get(id);

    if (
      !session ||
      session.generation !== generation ||
      session.binding !== BindingState.Verified ||
      session.integrationState !== IntegrationState.Ready ||
      !session.capabilities.userInput
    ) {
      return false;
    }

    session.status = SessionStatus.WaitingInput;
    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  acceptNativeUserInput(id: string, generation: string) {
    const session = this.sessions.get(id);

    if (
      !session ||
      session.generation !== generation ||
      session.status !== SessionStatus.WaitingInput ||
      session.binding !== BindingState.Verified ||
      session.integrationState !== IntegrationState.Ready
    ) {
      return false;
    }

    session.status = SessionStatus.Running;
    this.emit(RuntimeEvent.Snapshot);

    return true;
  }
  invalidate(connectorId: string) {
    for (const session of this.sessions.values()) {
      if (session.target.connectorId === connectorId) {
        this.subagentHistoryReaders.delete(session.id);

        session.subagents = session.subagents?.map((agent) =>
          [SubagentStatus.Queued, SubagentStatus.Running, SubagentStatus.WaitingInput].some(
            (candidateValue) => candidateValue === agent.status,
          )
            ? { ...agent, status: SubagentStatus.Unknown }
            : agent,
        );

        clearCurrentStep(session);
        session.binding = BindingState.Unverified;
        session.integrationState = IntegrationState.Disconnected;
        session.capabilities = { ...noCapabilities };
        this.options.permissions.cancelSession(session.id, session.generation);
        this.options.userInputs?.cancelSession(session.id, session.generation);
        this.publish(session.id, EventType.BindingLost, {});
      }
    }

    this.emit(RuntimeEvent.Snapshot);
  }
  select(id: string | null) {
    if (id && !this.sessions.has(id)) {
      throw new CodedError(ErrorCode.NOT_FOUND);
    }

    this.selectedId = id;
    this.terminal = null;
    this.emit(RuntimeEvent.Snapshot);
  }
  setTerminal(value: AppSnapshot['terminal']) {
    if (value && value.sessionId !== this.selectedId) {
      return;
    }

    if (JSON.stringify(value) === JSON.stringify(this.terminal)) {
      return;
    }

    this.terminal = value;
    this.emit(RuntimeEvent.Snapshot);
  }
  publish(sessionId: string | null, type: string, payload: unknown, occurredAt = Date.now()) {
    const message = type === EventType.Message ? historySchema.safeParse(payload) : null;
    const session = sessionId ? this.sessions.get(sessionId) : undefined;

    let returned = false;
    let counted = false;

    if (session && message?.success) {
      const shown = this.shown(session);

      this.images.offer(session.id, message.data);

      if (message.data.occurredAt >= (session.lastMessageAt ?? 0)) {
        session.lastMessageRole = message.data.role;
      }

      session.lastMessageAt = Math.max(session.lastMessageAt ?? 0, message.data.occurredAt);
      this.persistNative(session);
      returned = !shown && this.shown(session);

      counted =
        message.data.role === MessageRole.Assistant &&
        !message.data.tool &&
        this.unread.add(session.id, message.data.id, message.data.occurredAt);
    }

    const event = this.options.store.append({ sessionId, type, payload, occurredAt });

    this.emit(RuntimeEvent.Event, event);

    // A hidden session's new message brings it back to the lists; an unread reply changes its count there.
    if (returned || counted) {
      this.emit(RuntimeEvent.Snapshot);
    }

    return event;
  }
  snapshot(): AppSnapshot {
    const visible = this.visible();

    const sorted = visible.sort(
      (left, right) =>
        (right.lastMessageAt ?? right.createdAt ?? 0) - (left.lastMessageAt ?? left.createdAt ?? 0) ||
        left.id.localeCompare(right.id),
    );

    const selected = this.selectedId ? sorted.find((session) => session.id === this.selectedId) : undefined;
    const recent = sorted.slice(0, MAX_DEVICE_SESSIONS);
    const includesSelected = selected !== undefined && !recent.some((session) => session.id === selected.id);
    const sessions = includesSelected ? [...sorted.slice(0, MAX_DEVICE_SESSIONS - 1), selected] : recent;
    // Keep page cursors attached to the contiguous recency prefix. The selected older row is emitted as an exception;
    // the next page may repeat it, and the client deduplicates by ID, but must not skip the sessions before it.
    const pagePrefix = includesSelected ? sorted.slice(0, MAX_DEVICE_SESSIONS - 1) : sessions;

    const anchor = (provider: ProviderFilterValue) =>
      pagePrefix
        .filter(
          (session) =>
            provider === ProviderFilterValue.All ||
            (provider === ProviderFilterValue.Codex
              ? session.target.kind.startsWith('codex-')
              : !session.target.kind.startsWith('codex-')),
        )
        .sort(
          (left, right) =>
            (right.lastMessageAt ?? right.createdAt ?? 0) - (left.lastMessageAt ?? left.createdAt ?? 0) ||
            left.id.localeCompare(right.id),
        )
        .at(-1);

    const seed = (provider: ProviderFilterValue) =>
      this.options.store.sessionPageSeed(provider, anchor(provider));

    const generations = new Map(sessions.map((session) => [session.id, session]));

    const permissions = this.options.permissions.pending().filter((pending) => {
      return generations.get(pending.sessionId)?.generation === pending.generation;
    });

    const userInputs = (this.options.userInputs?.pending() ?? []).filter((pending) => {
      const session = generations.get(pending.sessionId);

      return session?.generation === pending.generation && session.capabilities.userInput;
    });

    return structuredClone(
      boundSnapshotChanges({
        sessions: boundSubagentSnapshots(
          sessions.map((session) => {
            const unread = this.unread.count(session.id);

            return {
              ...session,
              ...(this.pins.has(session.id) ? { pinned: true as const } : {}),
              ...(unread ? { unread } : {}),
            };
          }),
        ),
        sessionPages: {
          all: seed(ProviderFilterValue.All),
          claude: seed(ProviderFilterValue.Claude),
          codex: seed(ProviderFilterValue.Codex),
        },
        deviceStatus: DeviceStatus.Online,
        cursor: this.options.store.cursor(),
        permissions,
        userInputs,
        terminal: this.terminal,
        ...(this.rateLimits.length ? { rateLimits: this.rateLimits } : {}),
        ...(this.providerModels.size
          ? { models: [...this.providerModels].map(([provider, models]) => ({ provider, models })) }
          : {}),
        ...(this.projects.length ? { projects: this.projects } : {}),
        ...(this.jira === undefined ? {} : { jira: this.jira }),
      }),
    );
  }
  sessionPage(provider: ProviderFilterValue, cursor?: string) {
    const page = this.options.store.sessionPage(provider, cursor);

    return {
      ...page,
      sessions: page.sessions.map((listed) => {
        const live = this.sessions.get(listed.id);

        if (live) {
          return { ...live, ...(this.pins.has(live.id) ? { pinned: true as const } : {}) };
        }

        return {
          ...listed,
          binding: BindingState.Unverified,
          capabilities: {
            ...listed.capabilities,
            observe: true,
            prompt: false,
            interrupt: false,
            permission: false,
            restartSession: false,
            createSession: false,
          },
        };
      }),
    };
  }
}
