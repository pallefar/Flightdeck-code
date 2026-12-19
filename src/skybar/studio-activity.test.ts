import { expect, it, vi } from 'vitest';
import { StudioController } from '../studio/controller';
import { studioActivity } from './studio-activity';

const idle = { phase: 'idle', draft: null, process: null, workspace: null, execution: null, saved: false } as const;

it('shows only actual requests and keeps a cancelled turn cancelled after a late response', async () => {
  let complete!: (response: Response) => void;
  const fetcher = vi.fn<typeof fetch>().mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const studio = new StudioController(fetcher);
  const runs = () => studioActivity({ ...idle, phase: studio.getState().phase }).runs;
  expect(runs()).toEqual([]);
  const request = studio.submit({ connectionId: 'local', prompt: 'FIXTURE-PRIVATE', projectId: 'private-test' }, 'FIXTURE-TOKEN');
  expect(runs()[0]?.status).toBe('running');
  expect(JSON.stringify(runs())).not.toMatch(/FIXTURE|private-test/);
  studio.cancel();
  complete(new Response(JSON.stringify({status:'needs_input', questions:[{id:'one', question:'FIXTURE-PRIVATE'}]})));
  await request;
  expect(runs()[0]?.status).toBe('cancelled');
  expect(fetcher).toHaveBeenCalledTimes(1);
  studio.reset();
  expect(runs()).toEqual([]);
});

it('maps confirmed proposals, clarifications and permission questions to human review only', () => {
  for (const draft of ['workflow', 'subapp', 'questions', 'context', 'changed'] as const) {
    const activity = studioActivity({ ...idle, phase: 'result', draft });
    expect(activity.review).toBe('studio');
    expect(activity.runs[0]?.status).toBe('review');
  }
  expect(studioActivity({ ...idle, phase:'error' }).runs[0]?.status).toBe('failed');
  expect(studioActivity({ ...idle, phase:'result', draft:'refused' }).runs[0]?.status).toBe('failed');
});

it('distinguishes workspace progress from persisted outcomes, including human gates', () => {
  const snapshot = { ...idle, execution: 'completed', saved:true } as const;
  expect(studioActivity(snapshot).runs).toEqual([]);
  for (const workspace of ['loading', 'saving', 'running'] as const) {
    expect(studioActivity({ ...snapshot, workspace }).runs[0]?.status).toBe('running');
  }
  const expected = { running:'running', paused:'review', blocked:'failed', completed:'done', interrupted:'review' };
  for (const execution of Object.keys(expected) as (keyof typeof expected)[]) {
    const activity = studioActivity({ ...snapshot, workspace:'idle', execution });
    expect(activity.runs[0]?.status).toBe(expected[execution]);
    expect(activity.review).toBe(expected[execution] === 'review' ? 'editor' : null);
  }
  expect(studioActivity({ ...snapshot, workspace:'error' }).runs[0]?.status).toBe('review');
});

it('keeps template work separate from workflow execution and draft approvals', () => {
  const preparing = studioActivity({ ...idle, process:'preparing' });
  expect(preparing.runs.map(r => r.status)).toEqual(['running']);
  const receipt = studioActivity({ ...idle, process:'received', workspace:'idle', saved:true, execution:'paused' });
  expect(receipt.runs.map(r => r.status)).toEqual(['done', 'review']);
  expect(receipt.review).toBe('editor');
});
