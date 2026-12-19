import type { SkybarRun } from './SkybarAgents';
import type { StudioState } from '../studio/controller';
import type { WorkspaceState } from '../studio/workspace-controller';
import type { WorkspaceRun } from '../studio/workspace-client';

// Local state only. The panel must never receive transcript entries, credentials,
// model identifiers, graph data, project names, run IDs or server messages.
export type DraftEvent = 'workflow' | 'subapp' | 'questions' | 'context' | 'changed' | 'refused' | null;
interface Activity {
  phase: StudioState['phase'];
  draft: DraftEvent;
  process: 'preparing' | 'received' | null;
  workspace: WorkspaceState['phase'] | null;
  execution: WorkspaceRun['state'] | null;
  saved: boolean;
}

export function studioActivity(activity: Activity) {
  const runs: SkybarRun[] = [];
  function draft(status: SkybarRun['status'], stage: string) {
    runs.push({ id: 'author', agent: 'Draft builder', status, stage });
  }
  function workflow(status: SkybarRun['status'], stage: string) {
    runs.push({ id: 'workflow', agent: 'Workflow workspace', status, stage });
  }
  switch (activity.phase) {
    case 'requesting': draft('running', 'Waiting for Studio to return a draft'); break;
    case 'error': draft('failed', 'Check the request in the conversation'); break;
    case 'cancelled': draft('cancelled', 'Stopped waiting · remote work may continue'); break;
    case 'result':
      switch (activity.draft) {
        case 'workflow': draft('review', 'Check the workflow proposal'); break;
        case 'subapp': draft('review', 'Check the generated source'); break;
        case 'questions': draft('review', 'Answer the builder’s questions'); break;
        case 'context': draft('review', 'Review the context before sending'); break;
        case 'changed': draft('review', 'Context changed · check the draft again'); break;
        case 'refused': draft('failed', 'Studio declined the draft'); break;
      }
  }
  if (activity.process) {
    const pending = activity.process === 'preparing';
    runs.push({ id: 'template', agent: 'Process template', status: pending ? 'running' : 'done',
      stage: pending ? 'Preparing a draft' : 'Draft source received' });
  }
  switch (activity.workspace) {
    case 'loading': workflow('running', 'Loading the workspace'); break;
    case 'saving': workflow('running', 'Saving and checking the revision'); break;
    case 'running': workflow('running', 'Checking the run and its receipt'); break;
    case 'error': workflow('review', 'Operation unconfirmed · check the workspace'); break;
    case 'idle':
      switch (activity.execution) {
        case 'running': workflow('running', 'Last reported as running'); break;
        case 'completed': workflow('done', 'Execution confirmed in history'); break;
        case 'paused': workflow('review', 'Execution paused · inspect the run'); break;
        case 'blocked': workflow('failed', 'Execution blocked · inspect the run'); break;
        case 'interrupted': workflow('review', 'Execution interrupted · check history'); break;
        case null: if (activity.saved) workflow('done', 'Saved revision loaded'); break;
      }
  }
  const firstReview = runs.find(row => row.status === 'review');
  return { runs, review: firstReview ? (firstReview.id === 'author' ? 'studio' : 'editor') : null } as const;
}
