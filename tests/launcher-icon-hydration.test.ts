import assert from 'node:assert/strict';
import test from 'node:test';

import { makeAutoObservable, reaction, runInAction } from 'mobx';

import { replaceSnapshotIcon } from '../packages/app/src/shared/services/launcher/providers/app-manager/app-manager.lib.ts';

type Snapshot = { launchPointId: string; icon: string };

// Regression for #75: icons hydrated after the ribbon first rendered stayed
// generic until an unrelated provider change re-ran the launcher reaction.
test('hydrated icon reaches launcher models without another provider change', () => {
	const provider = makeAutoObservable({ launchPoints: [] as Snapshot[] });
	const rendered = new Map<string, string>();

	// Same tracking shape as LauncherService's reconcile reaction.
	const dispose = reaction(
		() => [provider].flatMap(p => p.launchPoints),
		snapshots => {
			for (const s of snapshots) rendered.set(s.launchPointId, s.icon);
		},
		{ fireImmediately: true },
	);

	runInAction(() => {
		provider.launchPoints = [{ launchPointId: 'yt', icon: 'generic' }];
	});
	assert.equal(rendered.get('yt'), 'generic');

	runInAction(() => {
		assert.equal(replaceSnapshotIcon(provider.launchPoints, 'yt', 'data:icon'), true);
	});
	assert.equal(rendered.get('yt'), 'data:icon');

	runInAction(() => {
		assert.equal(replaceSnapshotIcon(provider.launchPoints, 'missing', 'data:x'), false);
	});
	dispose();
});
