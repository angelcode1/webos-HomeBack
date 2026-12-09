import { observer } from 'mobx-react-lite';

import { useRibbonService } from '../../services';
import { NumericKeyboardProxy } from '../numeric-keyboard-proxy';
import { RibbonAppDrawer } from '../ribbon-app-drawer';
import { RibbonCard } from '../ribbon-card';
import { RibbonClockTile } from '../ribbon-clock-tile';

import s from './ribbon.module.scss';

export const Ribbon = observer((): JSX.Element => {
	const service = useRibbonService();

	return (
		<>
			{service.visible && service.warningText && (
				<div className={s.warning} role='status'>
					{service.warningText}
				</div>
			)}
			<div
				ref={service.ribbonRef}
				className={`${s.group} ${service.visible ? s.visible : ''}`}
				onClick={event => {
					// The group spans the screen; only clicks on it, not on a tile, dismiss.
					if (event.target === event.currentTarget) service.dismissFromBackdrop();
				}}
			>
				{service.launcherService.visible.map((launchPoint, index) => (
					<RibbonCard
						key={launchPoint.launchPointId}
						position={index}
						launchPoint={launchPoint}
					/>
				))}
			</div>
			<RibbonClockTile visible={service.visible} />
			<NumericKeyboardProxy />
			<RibbonAppDrawer />
		</>
	);
});
