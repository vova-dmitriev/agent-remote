import { AgentProvider, type ErrorCode } from '@protocol';
import { CLAUDE_MODELS } from './domain/claude.js';
import { RuntimeEvent } from './domain/runtime.js';
import { NativeProcesses } from './sessions/native-process.js';
import { SessionNames } from './sessions/session-names.js';
import { SessionRemover } from './sessions/session-removal.js';
import { SessionModelSwitch } from './sessions/session-model.js';
import { ProjectSessions } from './sessions/projects/project-sessions.js';
import { recentFolders } from './sessions/projects/recent-folders.js';
import { AUTO_CONTINUE_VARIABLE, startCodexAutoContinue } from './sessions/auto-continue/start.js';
import { createManagedSession } from './runtime/services/create-session.js';
import { CodexManager } from './runtime/services/codex-manager.js';
import { BridgeClient } from './desktop/bridge-client.js';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { mkdir } from 'node:fs/promises';
import { LocalStore } from './monitor/store.js';
import { OfferedImages } from './files/offered-images.js';
import { Monitor } from './monitor/monitor.js';
import { AdapterRegistry } from './adapters/registry.js';
import { UserInputBroker } from './commands/user-input-broker.js';
import { PermissionBroker } from './commands/permission-broker.js';
import { Dispatcher } from './commands/dispatcher.js';
import { RelayClient } from './relay-client.js';
import type { DesktopBindingEntry } from './runtime/source-poller.js';
import { createRelayRuntime } from './runtime/wiring/relay-runtime.js';
import { registerNativeAdapter } from './runtime/wiring/native-adapter.js';
import {
  claudeConfigDirectory,
  createDispatchOptions,
  openTranscriptSources,
} from './runtime/wiring/dispatch-options.js';
import { createAttachments } from './runtime/wiring/attachments.js';
import { startLocalSurface } from './runtime/wiring/local-surface.js';
import { startHookWiring } from './runtime/wiring/hook-wiring.js';
import { localSecret, socketPath, stateDirectory, multiUserMode, projectsRoot } from './config.js';
import { logDebug, logWarning } from './diagnostics/log.js';
import { saveRelayStatus } from './diagnostics/relay-status.js';
import { runtimeConfiguration } from './local/bootstrap/configuration.js';
import { openLocalServices } from './runtime/services/local-services.js';
import { NoRelay } from './local/bootstrap/no-relay.js';
import { startAnalytics } from './analytics/live.js';
import { RulesService } from './rules/service.js';
import { RulesStore } from './rules/store.js';
import { startJira } from './jira/start.js';
import { sendFirstPrompt } from './sessions/projects/first-prompt.js';

/** How often a shared machine's projects root is listed again. */
const PROJECTS_REFRESH_MS = 60_000;

export async function startDaemon(options: { legacyClaudeHooks?: boolean } = {}) {
  const config = await runtimeConfiguration(stateDirectory()),
    token = await localSecret();

  await mkdir(stateDirectory(), { recursive: true, mode: 0o700 });

  const inputEnabled = process.env.REMOTE_INPUT_ENABLED === '1',
    permissionsEnabled = process.env.REMOTE_PERMISSIONS_ENABLED === '1';

  const store = new LocalStore(join(stateDirectory(), 'state.sqlite'), config.deviceId),
    adapters = new AdapterRegistry(config.deviceId),
    permissions = new PermissionBroker(),
    userInputs = new UserInputBroker({ changed: () => monitor.emit(RuntimeEvent.Snapshot) });

  registerNativeAdapter(adapters, permissionsEnabled, inputEnabled);

  // Opening a named image exports it like the agent's own media; the service is created below.
  const images = new OfferedImages((session, path, name) =>
    attachments.export(session, 'local-image:' + path, { name, mimeType: '', path }),
  );

  const monitor = new Monitor({
    images,
    deviceId: config.deviceId,
    store,
    adapters,
    permissions,
    userInputs,
    allowSessionCreation: inputEnabled,
  });

  monitor.setProviderModels(AgentProvider.Claude, CLAUDE_MODELS);

  const localServices = await openLocalServices(config, stateDirectory(), (id) => monitor.session(id), {
    inputEnabled,
    baseEnvironment: process.env,
    native: { executable: 'codex' },
  });

  const { attachments, retryExports: retryAttachmentExports } = createAttachments(
    config,
    stateDirectory(),
    monitor,
    localServices,
  );

  const nativeProcesses = new NativeProcesses(claudeConfigDirectory());

  const dispatchOptions = createDispatchOptions({
    deviceId: config.deviceId,
    store,
    monitor,
    adapters,
    permissions,
    userInputs,
    inputEnabled,
    permissionsEnabled,
    stateDirectory: stateDirectory(),
    nativeProcesses,
    codex: () => codex,
    profiles: localServices.profiles,
    attachments,
  });

  const dispatcher = new Dispatcher(dispatchOptions);
  const localDispatcher = new Dispatcher(dispatchOptions);

  dispatcher.setConnection(false);
  const desktopBridge = new BridgeClient();
  const desktopBindings = new Map<string, DesktopBindingEntry>();
  const readers = openTranscriptSources(monitor, attachments, store);

  const codex = new CodexManager({
    monitor,
    adapters,
    permissions,
    userInputs,
    inputEnabled,
    permissionsEnabled,
    stateDirectory: stateDirectory(),
    attachments,
    ownAppServerOnly: multiUserMode(),
  });

  const names = new SessionNames({ monitor, adapters, readers, codex: () => codex });

  const models = new SessionModelSwitch({ monitor, adapters });

  const projects = new ProjectSessions({
    root: projectsRoot(),
    // A user's daemon on a shared machine offers only the projects root, never the machine's histories.
    ...(multiUserMode()
      ? {}
      : {
          recent: () =>
            recentFolders({
              claudeDirectory: claudeConfigDirectory(),
              codexHome: process.env.CODEX_HOME ?? join(homedir(), '.codex'),
            }),
        }),
    monitor,
    // The relay and the local surface check the owner before asking.
    create: (action) =>
      createManagedSession(action, {
        monitor,
        codex,
        profiles: localServices.profiles,
        directory: stateDirectory(),
      }),
    rename: (sessionId, title) => names.rename(sessionId, title),
    prompt: (sessionId, text) =>
      void sendFirstPrompt(
        { session: (id) => monitor.session(id), dispatch: (command) => dispatcher.dispatch(command) },
        sessionId,
        text,
      ).catch((error: unknown) => logDebug('sessions/first-prompt', error)),
  });

  const removal = new SessionRemover({
    monitor,
    adapters,
    codex: () => codex,
    stopClaude: async (session) => {
      const running = session.claudeSessionId
        ? await nativeProcesses.resolve(session.claudeSessionId, session.cwd)
        : undefined;

      if (running) {
        await nativeProcesses.stop(running);
      }
    },
  });

  const rules = new RulesService({ store: new RulesStore(), monitor });
  const jira = await startJira(monitor);

  const analytics = startAnalytics(monitor, {
    path: join(stateDirectory(), 'analytics.sqlite'),
    claudeHomes: [claudeConfigDirectory()],
    codexHomes: [process.env.CODEX_HOME ?? join(homedir(), '.codex')],
    // Claude Code keeps `.claude.json` in its config directory when one is set, else in the home directory.
    claudeStates: [join(process.env.CLAUDE_CONFIG_DIR ?? homedir(), '.claude.json')],
  });

  const hookServer = await startHookWiring({
    path: socketPath(),
    token,
    deviceId: config.deviceId,
    monitor,
    adapters,
    permissions,
    userInputs,
    inputEnabled,
    permissionsEnabled,
    codex,
    desktopBridge,
    desktopBindings,
    readers,
    legacyClaudeHooks: options.legacyClaudeHooks ?? false,
    store,
    nativeProcesses,
  });

  const { localController, localServer } = await startLocalSurface({
    config,
    stateDirectory: stateDirectory(),
    localServices,
    monitor,
    store,
    adapters,
    dispatcher: localDispatcher,
    readers,
    names,
    removal,
    models,
    projects,
    analytics,
    rules,
  }).catch(async (error: unknown) => {
    await hookServer.close();
    await analytics?.close();
    throw error;
  });

  const relay = config.relay
    ? new RelayClient(config.relay.relayUrl, config.relay.deviceToken)
    : new NoRelay();

  const { link, sourcePoller, nativePoller } = createRelayRuntime({
    relay,
    monitor,
    store,
    adapters,
    readers,
    dispatcher,
    permissions,
    userInputs,
    localController,
    profiles: localServices.profiles,
    retryAttachmentExports,
    desktopBridge,
    desktopBindings,
    inputEnabled,
    nativeProcesses,
    names,
    removal,
    models,
    projects,
    analytics,
    rules,
    jira,
  });

  sourcePoller.start();
  nativePoller.start();
  await codex.start();
  await projects.refresh();
  // ponytail: a minute's poll, not a watcher; a new project shows within a minute.
  const projectsTimer = setInterval(() => void projects.refresh(), PROJECTS_REFRESH_MS);

  // A user's daemon on a shared machine never reads the machine's Codex threads.
  const stopAutoContinue =
    inputEnabled && !multiUserMode() && process.env[AUTO_CONTINUE_VARIABLE] !== '0'
      ? startCodexAutoContinue({
          monitor,
          adapters,
          codexHome: process.env.CODEX_HOME ?? join(homedir(), '.codex'),
          stateDirectory: stateDirectory(),
        })
      : () => undefined;

  // A record left by an earlier companion, crashed or not, never describes this one.
  await saveRelayStatus(stateDirectory(), null).catch((error: unknown) => logWarning('main', error));
  relay.connect();

  const close = async () => {
    if (link.stopping) {
      return;
    }

    link.stopping = true;
    clearInterval(projectsTimer);
    stopAutoContinue();
    link.profileRelay.disconnect();
    sourcePoller.stop();
    nativePoller.stop();
    dispatcher.setConnection(false);
    localDispatcher.setConnection(false);
    await localServer.close();
    await localController.close();
    link.online = false;
    relay.close();
    permissions.close();
    userInputs.close();
    desktopBridge.close();
    await hookServer.close();
    await sourcePoller.drain();
    await dispatcher.drain();
    await localDispatcher.drain();
    await codex.close();
    await attachments.close();
    await adapters.close();
    await analytics?.close();
    store.close();
    localServices.database.close();
    await saveRelayStatus(stateDirectory(), null).catch((error: unknown) => logWarning('main', error));
  };

  relay.on(RuntimeEvent.Revoked, () => {
    relay.close();
    dispatcher.setConnection(false);
  });

  // The relay client keeps probing on a long interval; `remote status` reports the reason meanwhile.
  relay.on(RuntimeEvent.ProtocolUnsupported, (code: ErrorCode) => {
    dispatcher.setConnection(false);
    process.stderr.write(`${code}\n`);
    void saveRelayStatus(stateDirectory(), code).catch((error: unknown) => logWarning('main', error));
  });

  relay.on(RuntimeEvent.Online, () => {
    void saveRelayStatus(stateDirectory(), null).catch((error: unknown) => logWarning('main', error));
  });

  return {
    monitor,
    close,
    get legacyHookSocket() {
      return hookServer.legacyHookSocket;
    },
  };
}
