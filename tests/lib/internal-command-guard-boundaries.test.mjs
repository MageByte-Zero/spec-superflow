import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { dispatchCli } from '../../scripts/spec-superflow.mjs';

const ROOT = process.cwd();
const CLI = join(ROOT, 'scripts', 'spec-superflow.mjs');
const tempDirs = [];

afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop(), { recursive: true, force: true });
});

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function captureIo() {
  const output = { stdout: '', stderr: '' };
  return {
    output,
    io: {
      stdout: { write: text => { output.stdout += text; } },
      stderr: { write: text => { output.stderr += text; } },
    },
  };
}



describe('internal command and guard boundaries', () => {
  it('dispatches a command in-process with injected streams', async () => {
    const { io, output } = captureIo();
    let receivedArgs;
    let receivedIo;
    const result = await dispatchCli(['fixture', 'value'], {
      ...io,
      commands: {
        fixture: async () => ({ run: async (args, commandIo) => {
          receivedArgs = args;
          receivedIo = commandIo;
          commandIo.stdout.write('command output\n');
        } }),
      },
    });

    assert.equal(result.exitCode, 0);
    assert.deepEqual(receivedArgs, ['value']);
    assert.equal(receivedIo.stdout, io.stdout);
    assert.deepEqual(output, { stdout: 'command output\n', stderr: '' });
  });

});

describe('public command wrappers', () => {
  it('keeps the CLI success path, stdout, exit code, and cwd semantics', () => {
    const cwd = makeTempDir('ssf-cli-wrapper-');
    const result = spawnSync(process.execPath, [CLI, 'list'], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /No active changes/);

    assert.equal(result.stderr, '');
  });

  it('keeps the CLI validation failure, stderr, and exit code', () => {
    const result = spawnSync(process.execPath, [CLI, 'runtime', 'asset', 'read', '../package.json'], { encoding: 'utf8' });

    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /allowlist/i);
  });

});
