import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const script = path.resolve(import.meta.dirname, '../scripts/fix-ipk-installed-size.sh');

// Regression for issues #75 / #79: webOS's BusyBox-based opkg rejects ar members
// whose mode lacks S_IFREG ("644"), failing install with -5.
test('fix-ipk-installed-size keeps webOS-compatible ar headers', async () => {
	const dir = await mkdtemp(path.join(tmpdir(), 'fix-ipk-'));
	await mkdir(path.join(dir, 'control'));
	await mkdir(path.join(dir, 'data'));
	await writeFile(path.join(dir, 'debian-binary'), '2.0\n');
	await writeFile(path.join(dir, 'control/control'), 'Package: x\nArchitecture: all\n');
	await writeFile(path.join(dir, 'data/file'), 'hello\n');
	execFileSync('tar', ['czf', 'control.tar.gz', '-C', 'control', 'control'], { cwd: dir });
	execFileSync('tar', ['czf', 'data.tar.gz', '-C', 'data', 'file'], { cwd: dir });
	execFileSync('ar', ['rc', 'in.ipk', 'debian-binary', 'control.tar.gz', 'data.tar.gz'], { cwd: dir });

	execFileSync('bash', [script, path.join(dir, 'in.ipk')], { stdio: 'ignore' });

	const ipk = await readFile(path.join(dir, 'in.ipk'));
	assert.equal(ipk.subarray(0, 8).toString(), '!<arch>\n');
	const names: string[] = [];
	let offset = 8;
	while (offset < ipk.length) {
		const header = ipk.subarray(offset, offset + 60).toString('latin1');
		names.push(header.slice(0, 16).trimEnd());
		assert.equal(header.slice(40, 48).trimEnd(), '100644', `mode of ${names.at(-1)}`);
		assert.equal(header.slice(58, 60), '`\n');
		const size = Number(header.slice(48, 58).trim());
		offset += 60 + size + (size % 2);
	}
	assert.deepEqual(names, ['debian-binary', 'control.tar.gz', 'data.tar.gz']);
	assert.match(execFileSync('tar', ['xzOf', '-', 'control'], {
		input: execFileSync('ar', ['p', 'in.ipk', 'control.tar.gz'], { cwd: dir }),
	}).toString(), /^Installed-Size: \d+$/m);
});
