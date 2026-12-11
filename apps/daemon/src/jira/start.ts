import { ProviderFilterValue } from '@protocol';
import { jiraSettings } from '../config.js';
import type { Monitor } from '../monitor/monitor.js';
import { JiraClient } from './client.js';
import { readJiraCredentials } from './credentials.js';
import { allSessions } from './links.js';
import { JiraService } from './service.js';

/**
 * The owner's Jira board when this Mac is configured for one (`REMOTE_JIRA_*`); the snapshot says whether its
 * credentials file reads. Unconfigured, the device offers no board and the snapshot says nothing about Jira.
 */
export async function startJira(monitor: Pick<Monitor, 'sessionPage' | 'setJira'>) {
  const settings = jiraSettings();

  if (!settings) {
    return undefined;
  }

  const credentials = () => readJiraCredentials(settings.authFile);

  monitor.setJira(
    await credentials().then(
      () => true,
      () => false,
    ),
  );

  return new JiraService(new JiraClient(settings, credentials), settings.board, settings.url, () =>
    allSessions((cursor) => monitor.sessionPage(ProviderFilterValue.All, cursor)),
  );
}
