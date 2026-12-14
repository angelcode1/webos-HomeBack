import { computed, makeObservable, observable, reaction, runInAction } from 'mobx';

import { luna, LunaTopic } from 'shared/services/luna';
import type { LaunchPointInput } from '../../api/launch-point.interface';
import { genericInputIcon } from '../../model/icon-fallback';
import type { LaunchPointsProvider, ProviderState } from '../launch-points.provider';
import type { Device, InputManagerMessage } from './input-manager.interface';

export class InputProvider implements LaunchPointsProvider {
	private readonly topic = new LunaTopic<InputManagerMessage>(
		'luna://com.webos.service.eim/getAllInputStatus',
	);
	// Icon path reported by eim (iconPrefix + icon) -> loaded data URL.
	private readonly icons = observable.map<string, string>();
	private readonly requestedIcons = new Set<string>();

	public constructor() {
		makeObservable(
			this,
			{
				state: computed,
				launchPoints: computed.struct,
			},
			{ autoBind: true },
		);

		reaction(
			() => this.topic.message,
			message => {
				if (!message?.returnValue || !Array.isArray(message.devices)) return;
				for (const device of message.devices) this.loadIcon(device);
			},
			{ fireImmediately: true },
		);
	}

	public get state(): ProviderState {
		if (!this.topic.message) return 'loading';
		return this.topic.message.returnValue ? 'ready' : 'error';
	}

	public get launchPoints(): LaunchPointInput[] {
		const { message } = this.topic;
		if (!message?.returnValue || !Array.isArray(message.devices)) return [];

		return message.devices
			.filter(this.isPhysicalDevice)
			// Arrow call: autoBind only binds annotated members, and this one reads this.icons.
			.map(device => this.mapDeviceToLaunchPoint(device));
	}

	private loadIcon(device: Device): void {
		const path = iconPath(device);
		if (!path || this.requestedIcons.has(path)) return;
		this.requestedIcons.add(path);

		luna<{ dataUrl: string | null }>(`luna://${process.env.SERVICE_ID}/readIcon`, {
			paths: [path],
		})
			.then(response => {
				if (response.dataUrl) runInAction(() => this.icons.set(path, response.dataUrl!));
			})
			.catch(error => {
				// Keep the generic glyph; allow a retry on the next eim update.
				this.requestedIcons.delete(path);
				if (__DEV__) console.warn(`Unable to load input icon ${path}:`, error);
			});
	}

	private isPhysicalDevice(device: Device): boolean {
		return !('mvpdIcon' in device || 'pigImage' in device);
	}

	private mapDeviceToLaunchPoint(device: Device): LaunchPointInput {
		return {
			id: device.appId,
			launchPointId: `@input:${device.appId}`,
			title: device.label,
			icon: this.icons.get(iconPath(device)) ?? genericInputIcon,
			iconColor: '#ffffff',
		};
	}
}

const iconPath = ({ iconPrefix, icon }: Device): string =>
	typeof iconPrefix === 'string' && typeof icon === 'string' && icon
		? `${iconPrefix}${icon}`
		: '';
