import type { LaunchPointInput } from '../../api/launch-point.interface';

/** Swap in a hydrated icon by replacing the snapshot, not mutating it.
 * LauncherService's reaction tracks the provider's array entries, not their
 * fields, so an in-place `icon` write never reaches the rendered tiles. */
export const replaceSnapshotIcon = (
	launchPoints: LaunchPointInput[],
	launchPointId: string,
	icon: string,
): boolean => {
	const index = launchPoints.findIndex(lp => lp.launchPointId === launchPointId);
	if (index < 0) return false;
	launchPoints[index] = { ...launchPoints[index], icon };
	return true;
};
