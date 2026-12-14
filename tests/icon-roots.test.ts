import assert from 'node:assert/strict';
import test from 'node:test';

import { lexicalAllowedPath } from '../packages/service/src/app-catalog.ts';

test('icon allowlist covers updated system apps and eim input icons', () => {
	// Web Browser on webOS 8 (LG C3) reports its icons here.
	assert.equal(
		lexicalAllowedPath('/mnt/otncabi/usr/palm/applications/com.webos.app.browser/assets/hd1080/webbrowser_large_icon.png'),
		true,
	);
	// getAllInputStatus iconPrefix + icon.
	assert.equal(lexicalAllowedPath('/usr/palm/plugins/inputapps/assets/small/HDMI_1.png'), true);
	assert.equal(lexicalAllowedPath('/usr/palm/applications/com.webos.app.hdmi1/assets/icon.png'), true);
});

test('icon allowlist still rejects paths outside the roots', () => {
	assert.equal(lexicalAllowedPath('/usr/palm/plugins/inputapps/../../../etc/shadow'), false);
	assert.equal(lexicalAllowedPath('/mnt/otncabi/etc/passwd'), false);
	assert.equal(lexicalAllowedPath('/usr/palm/plugins/other/x.png'), false);
	assert.equal(lexicalAllowedPath('/etc/shadow'), false);
});
